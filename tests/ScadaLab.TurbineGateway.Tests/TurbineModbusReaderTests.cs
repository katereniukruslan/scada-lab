using System.Net;
using ScadaLab.TurbineGateway.Modbus;
using ScadaLab.TurbineGateway.Polling;

namespace ScadaLab.TurbineGateway.Tests;

public class TurbineModbusReaderTests
{
    [Fact]
    public async Task A_name_lookup_that_never_ends_is_no_answer_within_the_request_timeout()
    {
        // The resolver ignores the cancellation token on purpose: a system lookup may do so too.
        var never = new TaskCompletionSource<IPAddress[]>();
        using var reader = new TurbineModbusReader(
            new ModbusTurbineOptions { Id = "WTG01", Host = "wtg01" }, new RegisterOptions(),
            TimeSpan.FromMilliseconds(100), TimeProvider.System, (_, _) => never.Task);

        var reading = await reader.ReadAsync(CancellationToken.None).WaitAsync(TimeSpan.FromSeconds(5));

        Assert.IsType<TurbineReading.NoAnswer>(reading);
    }
}
