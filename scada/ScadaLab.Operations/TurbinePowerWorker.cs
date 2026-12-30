using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.Operations.ExpectedPower;
using ScadaLab.Operations.OverPower;
using ScadaLab.PlantStructure;

namespace ScadaLab.Operations;

/// <summary>Calculates the tags of a turbine again whenever its power or wind changes, and publishes them.</summary>
/// <remarks>Design: imperative shell around <see cref="ExpectedPowerRules"/> and <see cref="OverPowerRules"/>. Its own tags come back in the stream and are skipped.</remarks>
internal sealed class TurbinePowerWorker(
    ITagValues values, ICalculatedTags calculated, TurbinePowerCurves curves, IOptions<ExpectedPowerOptions> options) : BackgroundService
{
    // The turbines are read together: one batch for all of them.
    private static readonly TimeSpan Window = TimeSpan.FromMilliseconds(50);

    private sealed record Watched(TurbinePowerCurve Turbine, string Power, string Wind);

    private readonly Watched[] _watched =
        curves.Turbines.Select(t => new Watched(t, $"{t.Id}.ActivePower", $"{t.Id}.WindSpeed")).ToArray();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            // Subscribe first, then calculate from what is already there: a value that arrived earlier and stays the same would
            // never come as a change (the same order as for a client of the hub, ADR-0006).
            await using var batches = values.Changes(Window, stoppingToken).GetAsyncEnumerator(stoppingToken);
            var next = batches.MoveNextAsync();
            Calculate(_watched);

            for (; await next; next = batches.MoveNextAsync())
            {
                var changed = batches.Current.Select(c => c.Value.Name).ToHashSet(StringComparer.Ordinal);
                Calculate(_watched.Where(w => changed.Contains(w.Power) || changed.Contains(w.Wind)));
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // The host is stopping: the end of the stream is expected.
        }
    }

    private void Calculate(IEnumerable<Watched> turbines)
    {
        var tags = values.Snapshot().Tags.ToDictionary(t => t.Name, StringComparer.Ordinal);
        foreach (var (turbine, powerName, windName) in turbines)
        {
            // Without a tag there is nothing to calculate from: no calculated tag.
            if (tags.TryGetValue(powerName, out var power)) calculated.Set(OverPowerRules.Assess(turbine, power));
            if (!tags.TryGetValue(windName, out var wind)) continue;

            foreach (var tag in ExpectedPowerRules.At(turbine, wind, options.Value)) calculated.Set(tag);
        }
    }
}
