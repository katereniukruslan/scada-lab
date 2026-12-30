using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Tests.Quality;

// ADR-0002, examples A1–A10 and C1–C5: poll once a second, CommLossAfter 3 s.
public class QualityRulesTests
{
    private static readonly QualityOptions Options = new();
    private static readonly DateTimeOffset T0 = new(2026, 12, 13, 12, 0, 0, TimeSpan.Zero);
    private static readonly ReadOutcome Failed = new ReadOutcome.CommFailed();

    private static DateTimeOffset At(double seconds) => T0.AddSeconds(seconds);

    private static TagValue Start() => TagValue.NoDataYet("WTG01.ActivePower", "kW", "WTG01");

    private static TagValue Next(TagValue previous, ReadOutcome outcome, double seconds, Freshness freshness = Freshness.Fresh) =>
        QualityRules.Next(previous, outcome, freshness, At(seconds), Options);

    private static TagValue GoodAt10() => Next(Start(), new ReadOutcome.Read(1026.46), 10);

    [Fact]
    public void D3_a_source_timestamp_from_the_protocol_is_kept_and_the_received_time_is_ours()
    {
        // OPC UA carries the time the gateway read the turbine; Modbus does not (ADR-0002, D3).
        var value = Next(Start(), new ReadOutcome.Read(1026.46, At(-0.4)), 0);

        Assert.Equal(DataQuality.Good, value.Quality);
        Assert.Equal(At(-0.4), value.SourceTimestamp);
        Assert.Equal(At(0), value.ReceivedTimestamp);
    }

    [Fact]
    public void A2_first_successful_read_is_Good_with_the_time_of_the_response()
    {
        var value = Next(Start(), new ReadOutcome.Read(1026.46), 0);

        Assert.Equal(DataQuality.Good, value.Quality);
        Assert.Equal(1026.46, value.Value);
        Assert.Equal(At(0), value.SourceTimestamp);
        Assert.Equal(At(0), value.ReceivedTimestamp);
    }

    [Theory]
    [InlineData(11)]       // A3: one lost reply
    [InlineData(12.999)]   // A4: boundary, just under 3 s
    public void A3_A4_a_failure_shorter_than_CommLossAfter_keeps_the_value_as_it_was(double failureAt)
    {
        var previous = GoodAt10();

        var value = Next(previous, Failed, failureAt);

        Assert.Equal(previous, value);
    }

    [Theory]
    [InlineData(13)]   // A5: boundary, exactly 3 s
    [InlineData(60)]   // A6: long after
    public void A5_A6_from_CommLossAfter_on_the_value_is_Bad_and_kept(double failureAt)
    {
        var value = Next(GoodAt10(), Failed, failureAt);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.CommFailure, value.Reason);
        Assert.Equal(1026.46, value.Value);            // never a substituted zero
        Assert.Equal(At(10), value.SourceTimestamp);   // the age of the value stays visible
        Assert.Equal(At(10), value.ReceivedTimestamp);
    }

    [Fact]
    public void A7_the_first_successful_read_after_a_failure_is_Good_at_once()
    {
        var bad = Next(GoodAt10(), Failed, 60);

        var value = Next(bad, new ReadOutcome.Read(1100), 61);

        Assert.Equal(DataQuality.Good, value.Quality);
        Assert.Equal(1100, value.Value);
        Assert.Equal(At(61), value.ReceivedTimestamp);
    }

    [Fact]
    public void A9_a_rejected_request_is_Bad_at_once_and_keeps_the_last_value()
    {
        var value = Next(GoodAt10(), new ReadOutcome.Rejected(), 11);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.ConfigError, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    [Fact]
    public void A9_a_rejected_request_without_a_previous_value_is_Bad_without_value()
    {
        var value = Next(Start(), new ReadOutcome.Rejected(), 0);

        Assert.Equal(QualityReason.ConfigError, value.Reason);
        Assert.Null(value.Value);
    }

    [Fact]
    public void A10_a_failure_before_any_value_is_Bad_comm_failure_at_once()
    {
        var value = Next(Start(), Failed, 0);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.CommFailure, value.Reason);
        Assert.Null(value.Value);
    }

    [Fact]
    public void B4_a_value_from_a_stale_device_is_Uncertain_with_the_value_as_read()
    {
        var value = Next(Start(), new ReadOutcome.Read(1026.46), 10, Freshness.Stale);

        Assert.Equal(DataQuality.Uncertain, value.Quality);
        Assert.Equal(QualityReason.DeviceStale, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    [Fact]
    public void B9_a_value_whose_freshness_cannot_be_checked_is_Uncertain_but_not_called_frozen()
    {
        var value = Next(Start(), new ReadOutcome.Read(1026.46), 10, Freshness.Unverifiable);

        Assert.Equal(DataQuality.Uncertain, value.Quality);
        Assert.Equal(QualityReason.ConfigError, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    [Fact]
    public void C1_a_lost_link_wins_over_a_stale_heartbeat()
    {
        var uncertain = Next(Start(), new ReadOutcome.Read(1026.46), 10, Freshness.Stale);

        var value = Next(uncertain, Failed, 13);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.CommFailure, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    [Theory]
    [InlineData(double.NaN)]                // C2
    [InlineData(double.PositiveInfinity)]   // C3
    public void C2_C3_an_invalid_number_is_Bad_without_value(double sent)
    {
        var value = Next(GoodAt10(), new ReadOutcome.Read(sent), 11);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.InvalidValue, value.Reason);
        Assert.Null(value.Value);
    }

    [Fact]
    public void C4_negative_zero_is_a_valid_value()
    {
        var value = Next(Start(), new ReadOutcome.Read(-0.0), 0);

        Assert.Equal(DataQuality.Good, value.Quality);
        Assert.Equal(0.0, value.Value);
    }

    [Fact]
    public void C5_a_normal_value_after_an_invalid_one_is_Good()
    {
        var invalid = Next(GoodAt10(), new ReadOutcome.Read(double.NaN), 11);

        var value = Next(invalid, new ReadOutcome.Read(1100), 12);

        Assert.Equal(DataQuality.Good, value.Quality);
        Assert.Equal(1100, value.Value);
    }

    // ADR-0002, D8, examples G1–G5: the source answers, the value is missing for a reason on its side.
    private static readonly ReadOutcome Unreachable = new ReadOutcome.DeviceUnreachable();

    [Fact]
    public void G1_a_device_lost_behind_the_gateway_for_less_than_CommLossAfter_keeps_the_value_as_it_was()
    {
        var previous = GoodAt10();

        Assert.Equal(previous, Next(previous, Unreachable, 12.999));
    }

    [Fact]
    public void G2_from_CommLossAfter_on_it_is_Bad_with_a_reason_of_its_own_and_the_last_value()
    {
        var value = Next(GoodAt10(), Unreachable, 13);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.DeviceUnreachable, value.Reason);
        Assert.Equal(1026.46, value.Value);
        Assert.Equal(At(10), value.ReceivedTimestamp);
    }

    [Fact]
    public void G3_a_device_unreachable_before_any_value_is_Bad_at_once()
    {
        var value = Next(Start(), Unreachable, 0);

        Assert.Equal(QualityReason.DeviceUnreachable, value.Reason);
        Assert.Null(value.Value);
    }

    [Fact]
    public void G4_a_problem_reported_by_the_source_is_Bad_at_once_and_keeps_the_last_value()
    {
        var value = Next(GoodAt10(), new ReadOutcome.SourceFailed(), 11);

        Assert.Equal(DataQuality.Bad, value.Quality);
        Assert.Equal(QualityReason.SourceError, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    [Fact]
    public void G5_the_reason_follows_the_link_that_is_lost_now()
    {
        // The gateway was down, comes back, but the turbine behind it is still silent.
        var gatewayDown = Next(GoodAt10(), Failed, 60);

        var value = Next(gatewayDown, Unreachable, 61);

        Assert.Equal(QualityReason.DeviceUnreachable, value.Reason);
        Assert.Equal(1026.46, value.Value);
    }

    // TAG-5 over many random sequences: going Bad because of the link never changes the value or its timestamps.
    // Other invariants are enforced by the TagValue constructor, so any violation would throw here.
    [Fact]
    public void TAG_5_holds_for_random_sequences()
    {
        var random = new Random(2026);
        var value = Start();
        var heartbeat = HeartbeatState.Initial;
        double t = 0;

        for (var i = 0; i < 20_000; i++)
        {
            t += random.Next(1, 3) * 0.5;
            ReadOutcome outcome = random.Next(12) switch
            {
                < 5 => new ReadOutcome.Read(random.NextDouble() * 3600),
                < 8 => Failed,
                8 => new ReadOutcome.Rejected(),
                9 => Unreachable,
                10 => new ReadOutcome.SourceFailed(),
                _ => new ReadOutcome.Read(double.NaN),
            };
            if (outcome is ReadOutcome.Read)
            {
                heartbeat = heartbeat.Next((ushort)random.Next(3));
            }

            var next = QualityRules.Next(value, outcome, heartbeat.IsStale(Options) ? Freshness.Stale : Freshness.Fresh, At(t), Options);

            if (outcome is not ReadOutcome.Read)
            {
                Assert.Equal(value.Value, next.Value);
                Assert.Equal(value.SourceTimestamp, next.SourceTimestamp);
                Assert.Equal(value.ReceivedTimestamp, next.ReceivedTimestamp);
            }

            value = next;
        }
    }
}
