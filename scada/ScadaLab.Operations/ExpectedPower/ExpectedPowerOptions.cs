namespace ScadaLab.Operations.ExpectedPower;

internal sealed class ExpectedPowerOptions
{
    public const string SectionName = "Operations:ExpectedPower";

    /// <summary>
    /// How far below the expected power is still normal, in percent of the expected power. 15 is one of the two constants
    /// usual in ice loss studies (IEA Wind TCP Task 19, "constant -15% or -25% clean power curve drop"; ADR-0040).
    /// </summary>
    public double AllowedShortfallPercent { get; set; } = 15;

    // NaN fails every comparison, so it is rejected too.
    public bool IsValid => AllowedShortfallPercent is > 0 and < 100;
}
