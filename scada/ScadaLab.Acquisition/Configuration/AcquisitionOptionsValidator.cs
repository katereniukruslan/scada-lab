using Microsoft.Extensions.Options;
using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.OpcUa;

namespace ScadaLab.Acquisition.Configuration;

/// <summary>
/// Checks the <c>Acquisition</c> section at start: a wrong value stops the process with every problem listed,
/// instead of polling the wrong address and showing a plausible number.
/// </summary>
/// <remarks>Here are the rules shared by all protocols; each adapter checks its own settings.</remarks>
internal sealed class AcquisitionOptionsValidator : IValidateOptions<AcquisitionOptions>
{
    public ValidateOptionsResult Validate(string? name, AcquisitionOptions options)
    {
        var errors = Errors(options).ToList();
        return errors.Count == 0 ? ValidateOptionsResult.Success : ValidateOptionsResult.Fail(errors);
    }

    internal static IEnumerable<string> Errors(AcquisitionOptions options)
    {
        if (options.Quality.CommLossAfter <= TimeSpan.Zero)
        {
            yield return "Quality:CommLossAfter must be positive.";
        }

        if (options.Quality.HeartbeatStaleAfterRepeats < 1)
        {
            yield return "Quality:HeartbeatStaleAfterRepeats must be at least 1.";
        }

        if (options.Modbus.Devices.Count == 0 && options.OpcUa.Servers.Count == 0)
        {
            yield return "At least one Modbus device or OPC UA server is required.";
        }

        // Source names too: the HMI finds the tags of a silent source by its name (ADR-0002, D9).
        var sources = options.Modbus.Devices.Select(d => d.Name).Concat(options.OpcUa.Servers.Select(s => s.Name));
        foreach (var twice in sources.Where(n => !string.IsNullOrWhiteSpace(n))
            .GroupBy(n => n, StringComparer.Ordinal).Where(g => g.Count() > 1))
        {
            yield return $"Source '{twice.Key}' is configured twice.";
        }

        // Tag names are unique across protocols: the HMI knows a tag by its name only.
        var tagNames = new HashSet<string>(StringComparer.Ordinal);
        foreach (var error in ModbusOptionsRules.Errors(options.Modbus, tagNames)
            .Concat(OpcUaOptionsRules.Errors(options.OpcUa, tagNames)))
        {
            yield return error;
        }

        // "all" is the topic of all tags (ADR-0038): a device of that name could not be told from it.
        foreach (var name in tagNames.Where(n => Topics.DeviceOf(n) == Topics.All))
        {
            yield return $"Tag '{name}': a device must not be called '{Topics.All}'.";
        }
    }
}
