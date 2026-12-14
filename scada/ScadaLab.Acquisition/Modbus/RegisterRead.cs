namespace ScadaLab.Acquisition.Modbus;

/// <summary>How a read of holding registers ended, in Modbus terms; the adapter's own result before translation.</summary>
internal abstract record RegisterRead
{
    private RegisterRead() { }

    /// <summary>The registers, already assembled from big-endian bytes [APP 4.2].</summary>
    public sealed record Registers(ushort[] Values) : RegisterRead;

    /// <summary>No answer in time, connection refused or broken (scenarios S-02, S-06).</summary>
    public sealed record NoAnswer(string Detail) : RegisterRead;

    /// <summary>The device answered with an exception response [APP 7], e.g. 02 for an address outside its map (S-04).</summary>
    public sealed record Exception(int Code) : RegisterRead;
}
