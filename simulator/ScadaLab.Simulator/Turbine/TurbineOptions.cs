namespace ScadaLab.Simulator.Turbine;

/// <summary>Turbine simulation settings, section <c>Simulator:Turbine</c> in appsettings.json.</summary>
internal sealed class TurbineOptions
{
    public const string SectionName = "Simulator:Turbine";

    /// <summary>How often the turbine state is recalculated (and, from the next step, written to registers).</summary>
    public TimeSpan TickPeriod { get; set; } = TimeSpan.FromSeconds(1);

    public bool IsValid() => TickPeriod > TimeSpan.Zero;
}
