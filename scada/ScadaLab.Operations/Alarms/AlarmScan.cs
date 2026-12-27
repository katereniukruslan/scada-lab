using Microsoft.Extensions.Options;
using ScadaLab.Acquisition;
using ScadaLab.StationLayout;

namespace ScadaLab.Operations.Alarms;

/// <summary>Which alarms the station can have, and what the tags say about the cause of each.</summary>
internal sealed class AlarmScan(TurbinePowerCurves curves, IOptions<AlarmOptions> options)
{
    /// <param name="tags">All current values.</param>
    public IReadOnlyList<(AlarmDefinition Definition, int? Level)> Of(IReadOnlyList<TagValue> tags)
    {
        ArgumentNullException.ThrowIfNull(tags);

        var byName = tags.ToDictionary(t => t.Name, StringComparer.Ordinal);
        var turbines = curves.Turbines
            .Select(t => (t.Id, Power: byName.GetValueOrDefault($"{t.Id}.ActivePower")))
            .Where(t => t.Power is not null) // A turbine nobody reads has no alarms: the host warns about it at the start.
            .Select(t => (t.Id, Power: t.Power!))
            .ToArray();
        var sharedSources = turbines.GroupBy(t => t.Power.Source, StringComparer.Ordinal)
            .Where(g => g.Count() > 1).Select(g => g.Key).ToHashSet(StringComparer.Ordinal);

        var alarms = new List<(AlarmDefinition, int?)>();
        foreach (var source in sharedSources)
        {
            alarms.Add((options.Value.SilenceOf(source), AlarmCauses.SourceSilent([.. tags.Where(t => t.Source == source)])));
        }

        foreach (var (turbine, power) in turbines)
        {
            alarms.Add((options.Value.NoDataOf(turbine), AlarmCauses.NoData(power, sharedSources.Contains(power.Source))));
            if (byName.TryGetValue($"{turbine}.{OverPower.OverPowerRules.Level}", out var overPower))
            {
                alarms.Add((options.Value.OverPowerOf(turbine), AlarmCauses.OverPower(overPower)));
            }
        }

        return alarms;
    }
}
