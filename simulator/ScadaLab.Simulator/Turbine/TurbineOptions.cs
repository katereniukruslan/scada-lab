namespace ScadaLab.Simulator.Turbine;

/// <summary>Turbine simulation settings, section <c>Simulator:Turbine</c> in appsettings.json.</summary>
internal sealed class TurbineOptions
{
    public const string SectionName = "Simulator:Turbine";

    /// <summary>How often the turbine state is recalculated and written to registers.</summary>
    public TimeSpan TickPeriod { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>
    /// The name of this turbine in the farm, e.g. <c>WTG03</c>: one process is one turbine (ADR-0029), so the farm list
    /// gives each process its own id (<c>Simulator__Turbine__Id=WTG03</c>). Letters, digits and '-', at most 32.
    /// </summary>
    public string Id { get; set; } = "WTG01";

    /// <summary>
    /// Which entry of <see cref="Types"/> this process plays, e.g. <c>4.2MW</c>. One process is one turbine (ADR-0029),
    /// so the type is chosen per process: <c>Simulator__Turbine__Type=4.2MW</c>.
    /// </summary>
    public string Type { get; set; } = "";

    /// <summary>The catalogue of turbine types by name (ADR-0030). Names are compared ignoring case.</summary>
    public Dictionary<string, TurbineType> Types { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>The type this process plays. Valid only after <see cref="HasSelectedType"/> returned true.</summary>
    public TurbineType SelectedType => Types[Type];

    public bool IsValid() => TickPeriod > TimeSpan.Zero && HasValidId();

    // The id ends up in logs, file names of the launcher and later tag names: keep it to a safe, short alphabet.
    private bool HasValidId() =>
        Id.Length is > 0 and <= 32 && Id.All(c => char.IsAsciiLetterOrDigit(c) || c == '-');

    /// <summary>At least one type, and every type valid on its own.</summary>
    public bool HasValidTypes() => Types.Count > 0 && Types.Values.All(t => t.IsValid());

    /// <summary><see cref="Type"/> names an entry of <see cref="Types"/>.</summary>
    public bool HasSelectedType() => Types.ContainsKey(Type);
}
