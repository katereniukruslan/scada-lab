namespace ScadaLab.Acquisition;

/// <summary>Why a value is not <see cref="DataQuality.Good"/> (ADR-0002, D5); the UI uses it for the hint.</summary>
public enum QualityReason
{
    /// <summary>The value is good.</summary>
    None,

    /// <summary>Nothing has been polled yet.</summary>
    NoDataYet,

    /// <summary>
    /// The data source itself (a device or a gateway) has not answered for the configured time: timeout, connection
    /// refused or broken. Whether the source or the network failed cannot be told from here.
    /// </summary>
    CommFailure,

    /// <summary>
    /// The data source answered but rejected the request, e.g. a wrong address or node: retrying cannot help. With a
    /// value that is <see cref="DataQuality.Uncertain"/> the rejected request is the heartbeat (ADR-0002, D10).
    /// </summary>
    ConfigError,

    /// <summary>The device sent a value that is not a finite number (NaN, infinity).</summary>
    InvalidValue,

    /// <summary>The device answers, but its heartbeat has stopped changing.</summary>
    DeviceStale,

    /// <summary>
    /// The SCADA itself failed while reading or processing the tag: a bug, not the device or the link. The details
    /// are in the server log.
    /// </summary>
    InternalError,

    /// <summary>
    /// The data source (a gateway) answers, but says it has no data from the device behind it: the fault is on the far
    /// side of the gateway (ADR-0002, D8).
    /// </summary>
    DeviceUnreachable,

    /// <summary>
    /// The data source answers and reports a problem with this value, for a reason the SCADA does not tell apart. The
    /// source's own code is in the server log (ADR-0002, D8).
    /// </summary>
    SourceError,
}
