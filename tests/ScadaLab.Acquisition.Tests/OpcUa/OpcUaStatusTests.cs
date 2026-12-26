using ScadaLab.Acquisition.OpcUa;
using ScadaLab.Acquisition.Polling;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Tests.OpcUa;

// Status codes as they travel on the wire, so the tests do not need the OPC UA library ([UA Part 4 7.38], [UA Part 8 7.3]).
public class OpcUaStatusTests
{
    private const uint Good = 0x00000000;
    private const uint UncertainLastUsableValue = 0x40900000;
    private const uint BadNoCommunication = 0x80310000;
    private const uint BadWaitingForInitialData = 0x80320000;
    private const uint BadDeviceFailure = 0x808B0000;
    private const uint BadInternalError = 0x80020000; // the gateway's own bug (ADR-0034)
    private const uint BadDataUnavailable = 0x809E0000; // what OPC Foundation's UA-EdgeTranslator sends for a silent device
    private const uint BadUserAccessDenied = 0x801F0000;
    private const uint BadNodeIdInvalid = 0x80330000;
    private const uint BadNodeIdUnknown = 0x80340000;
    private const uint BadAttributeIdInvalid = 0x80350000;
    private const uint BadNotReadable = 0x803A0000;

    private static readonly DateTimeOffset Source = new(2026, 12, 22, 14, 45, 37, TimeSpan.Zero);

    [Fact]
    public void Good_double_is_a_value_with_the_source_timestamp()
    {
        var outcome = OpcUaStatus.ToOutcome(Good, 888.86, Source);

        Assert.Equal(new ReadOutcome.Read(888.86, Source), outcome);
    }

    [Fact]
    public void Good_float_or_integer_is_a_value_too()
    {
        Assert.Equal(new ReadOutcome.Read(1.5, Source), OpcUaStatus.ToOutcome(Good, 1.5f, Source));
        Assert.Equal(new ReadOutcome.Read(42, Source), OpcUaStatus.ToOutcome(Good, (ushort)42, Source));
    }

    [Fact]
    public void Good_without_a_source_timestamp_leaves_the_time_to_the_quality_rules()
    {
        Assert.Equal(new ReadOutcome.Read(1, null), OpcUaStatus.ToOutcome(Good, 1.0, null));
    }

    [Fact]
    public void Good_value_that_is_not_a_number_is_a_wrong_binding()
    {
        Assert.IsType<ReadOutcome.Rejected>(OpcUaStatus.ToOutcome(Good, "Running", Source));
        Assert.IsType<ReadOutcome.Rejected>(OpcUaStatus.ToOutcome(Good, null, Source));
    }

    [Theory]
    [InlineData(BadNoCommunication)]
    [InlineData(BadWaitingForInitialData)]
    [InlineData(BadNoCommunication | 0x0400)] // info bits do not change the code
    public void The_gateway_lost_or_not_yet_read_its_turbine_is_a_device_unreachable_behind_it(uint status)
    {
        Assert.IsType<ReadOutcome.DeviceUnreachable>(OpcUaStatus.ToOutcome(status, null, Source));
    }

    [Theory]
    [InlineData(BadNodeIdInvalid)]
    [InlineData(BadNodeIdUnknown)]
    [InlineData(BadAttributeIdInvalid)]
    [InlineData(BadNotReadable)]
    [InlineData(BadUserAccessDenied)]
    public void A_refused_request_is_our_configuration(uint status)
    {
        Assert.IsType<ReadOutcome.Rejected>(OpcUaStatus.ToOutcome(status, null, Source));
    }

    [Theory]
    [InlineData(BadDeviceFailure)]
    [InlineData(BadInternalError)]
    [InlineData(BadDataUnavailable)]
    [InlineData(0x80FF0000)] // a code nobody knows
    [InlineData(0xC0000000)] // severity 11, reserved: treat as Bad [UA Part 4 7.38]
    [InlineData(UncertainLastUsableValue)]
    public void Every_other_Bad_and_Uncertain_is_a_problem_the_source_reports(uint status)
    {
        Assert.IsType<ReadOutcome.SourceFailed>(OpcUaStatus.ToOutcome(status, 1.0, Source));
    }

    [Theory]
    [InlineData(0)] // RUNNING
    [InlineData(5)] // TEST
    [InlineData(6)] // COMMUNICATION_FAULT: each item reports its own Bad
    [InlineData(7)] // UNKNOWN
    public void A_server_that_serves_data_is_alive(int state)
    {
        Assert.IsType<HeartbeatReading.Alive>(OpcUaStatus.ToLink(Good, state));
    }

    [Theory]
    [InlineData(1)] // FAILED
    [InlineData(2)] // NO_CONFIGURATION
    [InlineData(3)] // SUSPENDED
    [InlineData(4)] // SHUTDOWN: values may still be Good but frozen (our experiment)
    public void A_server_that_does_not_serve_data_is_a_lost_link(int state)
    {
        Assert.IsType<HeartbeatReading.NoAnswer>(OpcUaStatus.ToLink(Good, state));
    }

    [Fact]
    public void A_heartbeat_is_a_UInt16_and_a_lost_device_says_nothing_about_it()
    {
        Assert.Equal(new HeartbeatReading.Value(65535), OpcUaStatus.ToHeartbeat(Good, (ushort)65535));
        Assert.IsType<HeartbeatReading.NoAnswer>(OpcUaStatus.ToHeartbeat(BadNoCommunication, null));
        Assert.IsType<HeartbeatReading.Rejected>(OpcUaStatus.ToHeartbeat(BadDeviceFailure, null));
        Assert.IsType<HeartbeatReading.Rejected>(OpcUaStatus.ToHeartbeat(Good, 1.5)); // the name points at another variable
    }

    [Fact]
    public void An_unreadable_state_is_rejected()
    {
        Assert.IsType<HeartbeatReading.Rejected>(OpcUaStatus.ToLink(BadNodeIdUnknown, null));
        Assert.IsType<HeartbeatReading.Rejected>(OpcUaStatus.ToLink(Good, null));
    }
}
