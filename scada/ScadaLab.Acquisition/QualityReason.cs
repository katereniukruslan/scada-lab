namespace ScadaLab.Acquisition;

/// <summary>Why a value is not <see cref="DataQuality.Good"/> (ADR-0002, D5); the UI uses it for the hint.</summary>
public enum QualityReason
{
    /// <summary>The value is good.</summary>
    None,

    /// <summary>Nothing has been polled yet.</summary>
    NoDataYet,

    /// <summary>No successful read for the configured time: timeout, connection refused or broken.</summary>
    CommFailure,

    /// <summary>The device answered but rejected the request, e.g. a wrong address: retrying cannot help.</summary>
    ConfigError,

    /// <summary>The device sent a value that is not a finite number (NaN, infinity).</summary>
    InvalidValue,

    /// <summary>The device answers, but its heartbeat has stopped changing.</summary>
    DeviceStale,
}
