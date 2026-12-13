namespace ScadaLab.Acquisition.Modbus;

/// <summary>
/// The order of the two 16-bit registers that hold one 32-bit value (ADR-0001).
/// </summary>
/// <remarks>
/// The specification fixes the byte order inside a register (big-endian, [APP 4.2]) but not the order of the
/// registers of a 32-bit value: devices differ, so the order is part of each point binding, not code.
/// </remarks>
internal enum WordOrder
{
    /// <summary>The register with the lower address holds the high word. Also called ABCD or big-endian.</summary>
    HighWordFirst,

    /// <summary>The register with the lower address holds the low word. Also called CDAB or word swap.</summary>
    LowWordFirst,
}
