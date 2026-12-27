namespace ScadaLab.Operations.Alarms;

/// <summary>
/// Follows a cause with a delay: on after it has been there without a break for the on-delay, off after it has been gone
/// for the off-delay [UA Part 9 B.1.5].
/// </summary>
/// <param name="IsOn">What the rest of the system sees.</param>
/// <param name="ChangingSince">Since when the cause says the opposite; <c>null</c> while the two agree.</param>
/// <remarks>Design: pure function. Time is an argument, so a delay of 15 s is tested without waiting.</remarks>
internal readonly record struct DelayedSwitch(bool IsOn, DateTimeOffset? ChangingSince = null)
{
    /// <param name="cause">Whether the cause is there; <c>null</c>: nobody knows.</param>
    /// <param name="now">The time of this look, UTC.</param>
    /// <param name="onDelay">How long the cause must be there.</param>
    /// <param name="offDelay">How long it must be gone.</param>
    public DelayedSwitch Next(bool? cause, DateTimeOffset now, TimeSpan onDelay, TimeSpan offDelay)
    {
        // Missing data changes nothing, and the wait starts again after it: "without a break" can no longer be said (ADR-0043).
        if (cause is null || cause == IsOn) return new(IsOn);

        var since = ChangingSince ?? now;
        return now - since >= (IsOn ? offDelay : onDelay) ? new(!IsOn) : new(IsOn, since);
    }
}
