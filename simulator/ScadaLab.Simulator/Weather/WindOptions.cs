namespace ScadaLab.Simulator.Weather;

/// <summary>Wind model settings, section <c>Simulator:Wind</c> in appsettings.json (architecture rule 4).</summary>
internal sealed class WindOptions
{
    public const string SectionName = "Simulator:Wind";

    /// <summary>Long-run average hub-height wind speed, m/s.</summary>
    public double MeanMs { get; set; } = 8;

    /// <summary>Spread of the wind speed around the mean (stationary standard deviation), m/s.</summary>
    public double StdDevMs { get; set; } = 2;

    /// <summary>How long a gust "remembers" itself: the time the deviation from the mean needs to shrink about 2.7 times.</summary>
    public TimeSpan CorrelationTime { get; set; } = TimeSpan.FromSeconds(60);

    /// <summary>Wind speed at start; the mean when not set.</summary>
    public double? InitialMs { get; set; }

    /// <summary>Seed for a repeatable run (demos, tests); a random run when not set.</summary>
    public int? Seed { get; set; }

    public bool IsValid() =>
        MeanMs >= 0 && StdDevMs >= 0 && CorrelationTime > TimeSpan.Zero && InitialMs is null or >= 0;
}
