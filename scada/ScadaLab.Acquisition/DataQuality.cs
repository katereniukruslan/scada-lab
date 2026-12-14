namespace ScadaLab.Acquisition;

/// <summary>How far a tag value can be trusted (ADR-0002). Ordered from best to worst.</summary>
public enum DataQuality
{
    /// <summary>A fresh value from a device that is alive.</summary>
    Good,

    /// <summary>A value was read, but the device looks hung: its heartbeat has stopped.</summary>
    Uncertain,

    /// <summary>No trustworthy value: no data yet, the link is lost, the request was rejected or the value is invalid.</summary>
    Bad,
}
