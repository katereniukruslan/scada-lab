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
/// </remarks>
internal sealed class ModbusDeviceConnection(ModbusDeviceOptions device) : IDisposable
{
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
        catch (Exception e) when (IsCommunicationFailure(e, cancellationToken))
        {
            // After a timeout a late answer could still arrive and be taken for the next request:
            // start the next poll on a fresh connection.
            Disconnect();
            return new RegisterRead.NoAnswer(e.Message);
        }
    }

    public void Disconnect()
    {
        _client?.Dispose();
        _client = null;
    }

    public void Dispose() => Disconnect();

    private async Task<ModbusTcpClient> ConnectedClientAsync(CancellationToken cancellationToken)
    {
        if (_client is { IsConnected: true })
        {
            return _client;
        }

        Disconnect();

        // Resolve on every connect: a compose service may get a new address after a restart.
        var addresses = await Dns.GetHostAddressesAsync(device.Host, AddressFamily.InterNetwork, cancellationToken);
        var address = addresses.FirstOrDefault()
            ?? throw new SocketException((int)SocketError.HostNotFound);

        var timeoutMs = (int)device.RequestTimeout.TotalMilliseconds;
        var client = new ModbusTcpClient { ConnectTimeout = timeoutMs, ReadTimeout = timeoutMs, WriteTimeout = timeoutMs };
        try
        {
            client.Connect(new IPEndPoint(address, device.Port), ModbusEndianness.BigEndian);
        }
        catch
        {
            client.Dispose();
            throw;
        }

        _client = client;
        return client;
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

    // Shutdown of the application is not a communication failure: let that cancellation propagate.
    // InvalidOperationException: FluentModbus 5.3.2 throws it with "The TCP connection closed unexpectedly"
    // when the device closes the connection (own experiment, 2026-12-13; docs/research/modbus/notes.md).
    private static bool IsCommunicationFailure(Exception e, CancellationToken cancellationToken) => e switch
    {
        OperationCanceledException => !cancellationToken.IsCancellationRequested,
        IOException or SocketException or TimeoutException or ModbusException or ObjectDisposedException => true,
        InvalidOperationException => true,
        // Connect in FluentModbus 5.3.2 wraps a refused connection in AggregateException (own experiment, 2026-12-13).
        AggregateException aggregate => aggregate.InnerExceptions.All(inner => IsCommunicationFailure(inner, cancellationToken)),
        _ => false,
    };
}
