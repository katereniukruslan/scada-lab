namespace ScadaLab.Acquisition;

/// <summary>
/// Where another module publishes a value it calculated from tags. It becomes a tag like any other: in the snapshot, in
/// the stream of changes and on the hub (ADR-0040).
/// </summary>
/// <remarks>
/// Design: a narrow port. Acquisition owns the current values (ADR-0013), so a module hands its value over instead of
/// opening a second way to the browser. It cannot tell a calculated name from a measured one: names must not collide.
/// </remarks>
public interface ICalculatedTags
{
    /// <summary>Stores a value and publishes it, unless it is no change (report by exception, ADR-0006).</summary>
    void Set(TagValue value);
}
