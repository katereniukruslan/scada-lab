using System.Buffers.Binary;
using System.Net;
using System.Net.Sockets;
using FluentModbus;
using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway.Modbus;

/// <summary>
/// A Modbus TCP connection to one turbine controller: connects on demand, reads its signals, reconnects after a failure.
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
    TimeProvider time,
    Func<string, CancellationToken, Task<IPAddress[]>>? lookUp = null) : ITurbineReader
{
    // The system resolver unless a test replaces it.
    private readonly Func<string, CancellationToken, Task<IPAddress[]>> _lookUp = lookUp
        ?? ((host, cancellationToken) => Dns.GetHostAddressesAsync(host, AddressFamily.InterNetwork, cancellationToken));

    private TcpClient? _tcp;
    private ModbusTcpClient? _client;

    public string TurbineId => turbine.Id;

    /// <summary>Reads active power and wind speed (function 03), in one request when their registers are neighbours, then the heartbeat.</summary>
    public async Task<TurbineReading> ReadAsync(CancellationToken cancellationToken)
    {
        try
        {
            var client = await ConnectedClientAsync(cancellationToken);

            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(requestTimeout);

            var (power, wind) = await ReadFloatsAsync(
                client, registers.ActivePowerAddress, registers.WindSpeedAddress, timeout.Token);
            // The poll time is the value's time: Modbus carries no timestamp, the gateway is the first to stamp it.
            return new TurbineReading.Values(power, wind, await ReadHeartbeatAsync(client, timeout.Token), time.GetUtcNow());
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

    // A refused heartbeat must not take the power and the wind with it: they were read.
    private async Task<ushort?> ReadHeartbeatAsync(ModbusTcpClient client, CancellationToken cancellationToken)
    {
        try
        {
            var bytes = await client.ReadHoldingRegistersAsync(registers.UnitId, registers.HeartbeatAddress, 1, cancellationToken);
            return BinaryPrimitives.ReadUInt16BigEndian(bytes.Span);
        }
        catch (ModbusException e) when (e.ExceptionCode > 0)
        {
            return null; // an exception response [APP 7]
        }
    }

    // One request also means one moment: power and wind of the same state of the controller. Registers that are not
    // neighbours are read separately, because a request across a gap may be rejected (docs/modbus-map.md).
    private async Task<(float First, float Second)> ReadFloatsAsync(
        ModbusTcpClient client, ushort first, ushort second, CancellationToken cancellationToken)
    {
        if (Math.Abs(second - first) == 2)
        {
            var start = Math.Min(first, second);
            var both = await client.ReadHoldingRegistersAsync(registers.UnitId, start, 4, cancellationToken);
            return (At(both, first), At(both, second));

            float At(Memory<byte> bytes, ushort address) =>
                Float32(bytes.Span.Slice(2 * (address - start), 4), registers.HighWordFirst);
        }

        return (await ReadOneAsync(first), await ReadOneAsync(second));

        async Task<float> ReadOneAsync(ushort address) => Float32(
            (await client.ReadHoldingRegistersAsync(registers.UnitId, address, 2, cancellationToken)).Span, registers.HighWordFirst);
    }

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

        // One limit for the lookup and the connect. WaitAsync: the wait ends in time even if the system lookup itself
        // cannot be cancelled.
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(requestTimeout);
        var addresses = await _lookUp(turbine.Host, timeout.Token).WaitAsync(timeout.Token);
        var address = addresses.FirstOrDefault() ?? throw new SocketException((int)SocketError.HostNotFound);

        // The gateway connects the socket itself: Connect in FluentModbus 5.3.2 reports a connect timeout as a plain
        // System.Exception (ModbusTcpClient.cs:171 at v5.3.2), which cannot be told apart from a bug. Here a timeout
        // is an OperationCanceledException of our own timer — a peer that drops the SYN (a pulled cable, a full
        // accept queue) gives a timeout, not a refusal.
        var tcp = new TcpClient(AddressFamily.InterNetwork);
        try
        {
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
