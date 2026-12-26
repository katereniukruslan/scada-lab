using Opc.Ua;
using ScadaLab.TurbineGateway.Modbus;
using ScadaLab.TurbineGateway.Polling;
using StatusCodes = Opc.Ua.StatusCodes;

namespace ScadaLab.TurbineGateway.Tests;

public class TurbineReadingTests
{
    private static readonly DateTimeOffset At = new(2026, 12, 22, 11, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Float32_reads_the_high_word_first_when_the_map_says_ABCD()
    {
        // 3600.0 is 0x4561 0x0000 (docs/modbus-map.md).
        Assert.Equal(3600f, TurbineModbusReader.Float32([0x45, 0x61, 0x00, 0x00], highWordFirst: true));
    }

    [Fact]
    public void Float32_swaps_the_words_when_the_map_says_CDAB()
    {
        Assert.Equal(3600f, TurbineModbusReader.Float32([0x00, 0x00, 0x45, 0x61], highWordFirst: false));
    }

    [Fact]
    public void Float32_needs_exactly_two_registers()
    {
        Assert.Throws<ArgumentException>(() => TurbineModbusReader.Float32([0x45, 0x61], highWordFirst: true));
    }

    [Fact]
    public void An_answer_becomes_Good_with_the_value_and_the_poll_time_as_source_timestamp()
    {
        var (value, status, source) = TurbinePoller.ToDataValue(new TurbineReading.Values(1506.5, 8.25, 7, At), TurbineSignal.ActivePower);

        Assert.Equal(1506.5, value);
        Assert.Equal(StatusCodes.Good, status);
        Assert.Equal(At.UtcDateTime, source);
    }

    [Fact]
    public void A_refused_heartbeat_is_Bad_alone_and_the_measurements_stay_Good()
    {
        var reading = new TurbineReading.Values(1506.5, 8.25, Heartbeat: null, At);

        Assert.Equal((null, StatusCodes.BadDeviceFailure, At.UtcDateTime), TurbinePoller.ToDataValue(reading, TurbineSignal.Heartbeat));
        Assert.Equal((1506.5, StatusCodes.Good, At.UtcDateTime), TurbinePoller.ToDataValue(reading, TurbineSignal.ActivePower));
    }

    [Fact]
    public void No_answer_becomes_Bad_NoCommunication_with_no_value()
    {
        // Rule 2: never a zero in place of missing data; OPC UA: Bad carries NULL.
        var (value, status, _) = TurbinePoller.ToDataValue(new TurbineReading.NoAnswer("timeout", At), TurbineSignal.WindSpeed);

        Assert.Null(value);
        Assert.Equal(StatusCodes.BadNoCommunication, status);
        Assert.True(StatusCode.IsBad(status));
    }

    [Fact]
    public void An_exception_response_becomes_Bad_DeviceFailure_with_no_value()
    {
        var (value, status, _) = TurbinePoller.ToDataValue(new TurbineReading.DeviceError("Modbus exception 2", At), TurbineSignal.ActivePower);

        Assert.Null(value);
        Assert.Equal(StatusCodes.BadDeviceFailure, status);
    }
}
