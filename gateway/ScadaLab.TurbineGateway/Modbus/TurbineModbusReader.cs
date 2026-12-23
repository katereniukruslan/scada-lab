using System.Buffers.Binary;
using System.Net;
using System.Net.Sockets;
using FluentModbus;
using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway.Modbus;

/// <summary>
/// A Modbus TCP connection to one turbine controller: connects on demand, reads the active power, reconnects after a failure.
/// </summary>
/// <remarks>
/// Design: a recovery point. Library and network exceptions are caught here and become <see cref="TurbineReading"/>
/// values; the poll loop above never sees a socket exception. The gateway is the OEM's product, so it has its own
/// Modbus client and shares no code with the SCADA's Acquisition module (ADR-0034).
/// </remarks>
internal sealed class TurbineModbusReader(
    ModbusTurbineOptions turbine,
    RegisterOptions registers,
    TimeSpan requestTimeout,
    TimeProvider time) : ITurbineReader
{
    private TcpClient? _tcp;
    private ModbusTcpClient? _client;

    public string TurbineId => turbine.Id;

    /// <summary>Reads the float32 active power (function 03, two registers in one request).</summary>
    public async Task<TurbineReading> ReadActivePowerAsync(CancellationToken cancellationToken)
    {
        try
        {
            var client = await ConnectedClientAsync(cancellationToken);

            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(requestTimeout);

            var bytes = await client.ReadHoldingRegistersAsync(registers.UnitId, registers.ActivePowerAddress, 2, timeout.Token);
            // The poll time is the value's time: Modbus carries no timestamp, the gateway is the first to stamp it.
            return new TurbineReading.Value(Float32(bytes.Span, registers.HighWordFirst), time.GetUtcNow());
        }
        catch (ModbusException e) when (e.ExceptionCode > 0)
        {
            // An exception response: the device is reachable and the link stays usable [APP 7].
            return new TurbineReading.DeviceError($"Modbus exception {(int)e.ExceptionCode}", time.GetUtcNow());
        }
        catch (Exception e) when (IsCommunicationFailure(e, cancellationToken))
        {
            // A late answer after a timeout could be taken for the next request: start again on a fresh connection.
            Disconnect();
            return new TurbineReading.NoAnswer(e.Message, time.GetUtcNow());
        }
        catch
        {
            // Unexpected: the poller publishes it and polls again. The request may be half done, so the next poll
            // must not reuse this connection either.
            Disconnect();
            throw;
        }
    }

    public void Dispose() => Disconnect();

    /// <summary>Decodes a float32 from the data bytes of two registers.</summary>
    /// <param name="bytes">Four bytes as they came in the frame: each register most significant byte first [APP 4.2].</param>
    /// <param name="highWordFirst">Whether the lower register holds the high word (ABCD), ADR-0001.</param>
    internal static float Float32(ReadOnlySpan<byte> bytes, bool highWordFirst)
    {
        if (bytes.Length != 4)
        {
            throw new ArgumentException("A float32 takes exactly two registers (4 bytes).", nameof(bytes));
        }

        uint first = BinaryPrimitives.ReadUInt16BigEndian(bytes);
        uint second = BinaryPrimitives.ReadUInt16BigEndian(bytes[2..]);
        var bits = highWordFirst ? (first << 16) | second : (second << 16) | first;
        return BitConverter.UInt32BitsToSingle(bits);
    }

    private void Disconnect()
    {
        _client?.Dispose();
        _client = null;
        // The socket is ours, not the Modbus client's (Initialize with an external TcpClient): close it here.
        _tcp?.Dispose();
        _tcp = null;
    }

    private async Task<ModbusTcpClient> ConnectedClientAsync(CancellationToken cancellationToken)
    {
        if (_client is { IsConnected: true })
        {
            return _client;
        }

        Disconnect();
        var addresses = await Dns.GetHostAddressesAsync(turbine.Host, AddressFamily.InterNetwork, cancellationToken);
        var address = addresses.FirstOrDefault() ?? throw new SocketException((int)SocketError.HostNotFound);

        // The gateway connects the socket itself: Connect in FluentModbus 5.3.2 reports a connect timeout as a plain
        // System.Exception (ModbusTcpClient.cs:171 at v5.3.2), which cannot be told apart from a bug. Here a timeout
        // is an OperationCanceledException of our own timer — a peer that drops the SYN (a pulled cable, a full
        // accept queue) gives a timeout, not a refusal.
        var tcp = new TcpClient(AddressFamily.InterNetwork);
        try
        {
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(requestTimeout);
            await tcp.ConnectAsync(new IPEndPoint(address, turbine.Port), timeout.Token);

            var client = new ModbusTcpClient();
            client.Initialize(tcp, ModbusEndianness.BigEndian);
            (_tcp, _client) = (tcp, client);
            return client;
        }
        catch
        {
            tcp.Dispose();
            throw;
        }
    }

    // A failure of the link, not of the program: these end one poll, the next poll tries again.
    // Our own shutdown (the host's token) is not a failure and goes up.
    private static bool IsCommunicationFailure(Exception e, CancellationToken shutdown) => e switch
    {
        OperationCanceledException => !shutdown.IsCancellationRequested,
        SocketException or IOException or TimeoutException or ModbusException or ObjectDisposedException => true,
        // FluentModbus 5.3.2 throws it with "The TCP connection closed unexpectedly" when the device closes the connection.
        InvalidOperationException => true,
        _ => false,
    };
}
