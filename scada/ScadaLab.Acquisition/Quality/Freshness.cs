namespace ScadaLab.Acquisition.Quality;

/// <summary>What the heartbeat says about the values of a device that answers (ADR-0002, D6 and D10).</summary>
internal enum Freshness
{
    /// <summary>The heartbeat moves, or the device has none by configuration.</summary>
    Fresh,

    /// <summary>The heartbeat has stopped: <see cref="HeartbeatState.IsStale"/>.</summary>
    Stale,

    /// <summary>A heartbeat is configured, but the device rejects reading it: a frozen device would go unnoticed.</summary>
    Unverifiable,
}
