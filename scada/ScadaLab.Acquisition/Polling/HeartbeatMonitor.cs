using Microsoft.Extensions.Logging;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Polling;

/// <summary>
/// Follows one heartbeat from poll to poll: of a source, or of one device behind a gateway. Says what it means for the
/// values and logs a refused heartbeat when that starts, not on every poll.
/// </summary>
/// <param name="owner">Whose heartbeat it is, for the log.</param>
/// <param name="endpoint">Where it is read, for the log.</param>
/// <param name="quality">When a repeated heartbeat counts as stopped.</param>
/// <param name="logger">The log of the poll loop.</param>
internal sealed class HeartbeatMonitor(string owner, string endpoint, QualityOptions quality, ILogger logger)
{
    private HeartbeatState _state = HeartbeatState.Initial;
    private bool _rejected;

    public Freshness Freshness => _rejected ? Freshness.Unverifiable
        : _state.IsStale(quality) ? Freshness.Stale
        : Freshness.Fresh;

    /// <summary>Takes the heartbeat of one poll.</summary>
    public void Take(HeartbeatReading reading)
    {
        // A failed read is the link rule's business (ADR-0002, D6): it says nothing about the heartbeat or its address.
        if (reading is HeartbeatReading.NoAnswer)
        {
            return;
        }

        if (reading is HeartbeatReading.Value value)
        {
            _state = _state.Next(value.Counter);
        }

        var rejected = reading is HeartbeatReading.Rejected;
        if (rejected && !_rejected)
        {
            logger.LogWarning(
                "{Device}: the heartbeat cannot be read, {Endpoint} rejects the request; a frozen device would go unnoticed, so its tags are not Good. Check the configured heartbeat",
                owner, endpoint);
        }

        _rejected = rejected;
    }
}
