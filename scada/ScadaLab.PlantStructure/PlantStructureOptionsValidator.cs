using Microsoft.Extensions.Options;

namespace ScadaLab.PlantStructure;

/// <summary>Checks the <c>PlantStructure</c> section at start: a wrong structure stops the process with every problem listed.</summary>
internal sealed class PlantStructureOptionsValidator : IValidateOptions<PlantStructureOptions>
{
    public ValidateOptionsResult Validate(string? name, PlantStructureOptions options)
    {
        var errors = Errors(options).ToList();
        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }

    internal static IEnumerable<string> Errors(PlantStructureOptions options)
    {
        var types = options.WindTurbineTypes.Select(t => t.Id).ToHashSet(StringComparer.Ordinal);
        var substation = options.Substation;
        var levels = substation.VoltageLevels.Select(l => l.Id).ToHashSet(StringComparer.Ordinal);
        var busbars = substation.VoltageLevels.SelectMany(l => l.BusbarSections).Select(b => b.Id).ToHashSet(StringComparer.Ordinal);

        if (string.IsNullOrWhiteSpace(options.Name)) yield return "PlantStructure: Name is required.";
        if (levels.Count == 0) yield return "Substation: at least one voltage level is required.";
        if (options.Feeders.Count == 0) yield return "PlantStructure: at least one feeder is required.";

        foreach (var error in IdErrors(options)) yield return error;
        foreach (var error in TypeErrors(options.WindTurbineTypes)) yield return error;

        foreach (var level in substation.VoltageLevels)
        {
            if (!IsPositive(level.NominalVoltageKv)) yield return $"Voltage level '{level.Id}': NominalVoltageKv must be above 0.";
        }

        foreach (var transformer in substation.PowerTransformers)
        {
            var at = $"Transformer '{transformer.Id}'";
            if (transformer.Ends.Count < 2) yield return $"{at}: at least two Ends are required.";
            foreach (var end in transformer.Ends.Where(e => !levels.Contains(e.VoltageLevel)))
            {
                yield return $"{at}: unknown voltage level '{end.VoltageLevel}'.";
            }
        }

        foreach (var feeder in options.Feeders)
        {
            var at = $"Feeder '{feeder.Id}'";
            if (!busbars.Contains(feeder.BusbarSection)) yield return $"{at}: unknown busbar section '{feeder.BusbarSection}'.";
            if (feeder.WindTurbines.Count == 0) yield return $"{at}: at least one turbine is required.";

            foreach (var turbine in feeder.WindTurbines.Where(t => !types.Contains(t.Type)))
            {
                yield return $"Turbine '{turbine.Id}': unknown turbine type '{turbine.Type}'.";
            }
        }
    }

    private static IEnumerable<string> TypeErrors(List<WindTurbineTypeOptions> types)
    {
        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var type in types)
        {
            var at = $"Turbine type '{type.Id}'";
            if (string.IsNullOrWhiteSpace(type.Id)) yield return "Turbine type: Id is required.";
            else if (!ids.Add(type.Id)) yield return $"{at}: this Id is used twice.";

            if (!IsPositive(type.RatedPowerKw)) yield return $"{at}: RatedPowerKw must be above 0.";
            if (IsPositive(type.RatedPowerKw) && !(double.IsFinite(type.MaxPowerKw) && type.MaxPowerKw > type.RatedPowerKw))
            {
                yield return $"{at}: MaxPowerKw must be above RatedPowerKw.";
            }

            if (!IsPositive(type.CutInWindSpeedMs)) yield return $"{at}: CutInWindSpeedMs must be above 0.";
            var hasRange = double.IsFinite(type.CutOutWindSpeedMs) && type.CutOutWindSpeedMs > type.CutInWindSpeedMs;
            if (!hasRange)
            {
                yield return $"{at}: CutOutWindSpeedMs must be above CutInWindSpeedMs.";
            }

            // Only against ratings that are right themselves: one mistake, one message.
            if (hasRange && IsPositive(type.RatedPowerKw) && !IsCurve(type)) yield return $"{at}: PowerCurve needs increasing wind speeds from cut-in to cut-out and power from 0 to RatedPowerKw.";
        }
    }

    private static bool IsCurve(WindTurbineTypeOptions type)
    {
        var points = type.PowerCurve;
        return points.Count >= 2
            && points[0].WindSpeedMs <= type.CutInWindSpeedMs
            && points[^1].WindSpeedMs >= type.CutOutWindSpeedMs
            && points.All(p => p.PowerKw >= 0 && p.PowerKw <= type.RatedPowerKw)
            && points.Zip(points.Skip(1)).All(pair => pair.First.WindSpeedMs < pair.Second.WindSpeedMs);
    }

    // One set for all equipment: an id names one thing in the whole plant, on the diagram and in the tags.
    private static IEnumerable<string> IdErrors(PlantStructureOptions options)
    {
        var substation = options.Substation;
        var equipment = new[] { ("Substation", substation.Id) }
            .Concat(substation.VoltageLevels.Select(l => ("Voltage level", l.Id)))
            .Concat(substation.VoltageLevels.SelectMany(l => l.BusbarSections).Select(b => ("Busbar section", b.Id)))
            .Concat(substation.PowerTransformers.Select(t => ("Transformer", t.Id)))
            .Concat(options.Feeders.Select(f => ("Feeder", f.Id)))
            .Concat(options.Feeders.SelectMany(f => f.WindTurbines).Select(t => ("Turbine", t.Id)));

        var ids = new HashSet<string>(StringComparer.Ordinal);
        foreach (var (kind, id) in equipment)
        {
            if (string.IsNullOrWhiteSpace(id)) yield return $"{kind}: Id is required.";
            // The device of a tag is the part of its name before the first dot, so an id with a dot matches no tag.
            else if (id.Contains('.', StringComparison.Ordinal)) yield return $"{kind} '{id}': no dot in an Id.";
            else if (!ids.Add(id)) yield return $"{kind} '{id}': this Id is used twice.";
        }
    }

    private static bool IsPositive(double value) => double.IsFinite(value) && value > 0;
}
