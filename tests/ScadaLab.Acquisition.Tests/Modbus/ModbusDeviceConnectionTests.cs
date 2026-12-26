using System.Net;
using ScadaLab.Acquisition.Modbus;

namespace ScadaLab.Acquisition.Tests.Modbus;

public class ModbusDeviceConnectionTests
{
    [Fact]
    public async Task A_name_lookup_that_never_ends_is_no_answer_within_the_request_timeout()
    {
        // The resolver ignores the cancellation token on purpose: a system lookup may do so too.
        var never = new TaskCompletionSource<IPAddress[]>();
        using var connection = new ModbusDeviceConnection(
            new ModbusDeviceOptions { Name = "WTG01", Host = "wtg01", RequestTimeout = TimeSpan.FromMilliseconds(100) },
            (_, _) => never.Task);

        var read = await connection.ReadHoldingRegistersAsync(0, 2, CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(5));

        Assert.IsType<RegisterRead.NoAnswer>(read);
    }
}
