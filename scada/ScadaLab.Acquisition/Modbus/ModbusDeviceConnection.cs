using System.Buffers.Binary;
using System.Net;
using System.Net.Sockets;
using FluentModbus;

namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// A Modbus TCP connection to one device: connects on demand, reads holding registers, reconnects after a failure.
/// The only class of the SCADA that knows the Modbus library (ADR-0003, ADR-0013).
/// </summary>
/// <remarks>
/// Design: a recovery point. Library and network exceptions are caught here and turned into
/// <see cref="RegisterRead"/> values; nothing above has to know which exceptions a socket throws.
/// Which exceptions count as a failure is decided by <see cref="ModbusFailures"/>.
/// </remarks>
/// <param name="device">Where the device is and how long to wait for it.</param>
/// <param name="lookUp">Finds the addresses of a host; the system resolver unless a test replaces it.</param>
internal sealed class ModbusDeviceConnection(
    ModbusDeviceOptions device, Func<string, CancellationToken, Task<IPAddress[]>>? lookUp = null) : IDisposable
{
    private readonly Func<string, CancellationToken, Task<IPAddress[]>> _lookUp = lookUp
        ?? ((host, cancellationToken) => Dns.GetHostAddressesAsync(host, AddressFamily.InterNetwork, cancellationToken));

    private TcpClient? _tcp;
    private ModbusTcpClient? _client;

    /// <summary>Reads <paramref name="count"/> holding registers (function 03) starting at a 0-based address.</summary>
    public async Task<RegisterRead> ReadHoldingRegistersAsync(ushort address, ushort count, CancellationToken cancellationToken)
    {
        try
        {
            var client = await ConnectedClientAsync(cancellationToken);

            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            timeout.CancelAfter(device.RequestTimeout);

            // The low-level API returns the data bytes as they came in the frame.
            var bytes = await client.ReadHoldingRegistersAsync(device.UnitId, address, count, timeout.Token);
            return new RegisterRead.Registers(ToRegisters(bytes.Span));
        }
        catch (ModbusException e) when (e.ExceptionCode > 0)
        {
            // An exception response: the device is reachable and the link stays usable [APP 7].
            return new RegisterRead.Exception((int)e.ExceptionCode);
        }
        catch (Exception e) when (ModbusFailures.IsCommunicationFailure(e, cancellationToken))
        {
            // After a timeout a late answer could still arrive and be taken for the next request:
            // start the next poll on a fresh connection.
            Disconnect();
            return new RegisterRead.NoAnswer(e.Message);
        }
        catch
        {
            // Unexpected: the poller marks the tag and polls again (ADR-0002, D7). The request may be half done, so
            // the next poll must not reuse this connection either.
            Disconnect();
            throw;
        }
    }

    public void Disconnect()
    {
        _client?.Dispose();
        _client = null;
        // The socket is ours, not the Modbus client's (Initialize with an external TcpClient): close it here.
        _tcp?.Dispose();
        _tcp = null;
    }

    public void Dispose() => Disconnect();

    private async Task<ModbusTcpClient> ConnectedClientAsync(CancellationToken cancellationToken)
    {
        if (_client is { IsConnected: true })
        {
            return _client;
        }

        Disconnect();

        // One limit for the lookup and the connect: a slow resolver must not keep a lost device Good (ADR-0002, D1).
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(device.RequestTimeout);

        // Resolve on every connect: a compose service may get a new address after a restart.
        // WaitAsync: the wait ends in time even if the system lookup itself cannot be cancelled.
        var addresses = await _lookUp(device.Host, timeout.Token).WaitAsync(timeout.Token);
        var address = addresses.FirstOrDefault()
            ?? throw new SocketException((int)SocketError.HostNotFound);

        // Connect the socket here, not with ModbusTcpClient.Connect: in FluentModbus 5.3.2 that reports a connect
        // timeout as a plain System.Exception (ModbusTcpClient.cs:171 at v5.3.2), which ModbusFailures rightly treats
        // as a bug, so the poll loop of the device ended. A device that drops the SYN (a pulled cable, a full accept
        // queue) times out here as our own OperationCanceledException: a communication failure (docs/research/modbus/notes.md).
        var tcp = new TcpClient(AddressFamily.InterNetwork);
        try
        {
            await tcp.ConnectAsync(new IPEndPoint(address, device.Port), timeout.Token);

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

    // Each register is two bytes, most significant first [APP 4.2].
    private static ushort[] ToRegisters(ReadOnlySpan<byte> bytes)
    {
        var registers = new ushort[bytes.Length / 2];
        for (var i = 0; i < registers.Length; i++)
        {
            registers[i] = BinaryPrimitives.ReadUInt16BigEndian(bytes[(2 * i)..]);
        }

        return registers;
    }
}
