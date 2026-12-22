using Microsoft.Extensions.Options;
using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.OpcUa;

namespace ScadaLab.Acquisition.Configuration;

/// <summary>
/// Checks the <c>Acquisition</c> section at start: a wrong value stops the process with every problem listed,
/// instead of polling the wrong address and showing a plausible number.
/// </summary>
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

        // Tag names are unique across protocols: the HMI knows a tag by its name only.
        var tagNames = new HashSet<string>(StringComparer.Ordinal);
        foreach (var error in ModbusErrors(options.Modbus, tagNames).Concat(OpcUaErrors(options.OpcUa, tagNames)))
        {
            yield return error;
        }
    }

    private static IEnumerable<string> ModbusErrors(ModbusOptions modbus, HashSet<string> tagNames)
    {
        foreach (var device in modbus.Devices)
        {
            var at = $"Device '{device.Name}'";
            if (string.IsNullOrWhiteSpace(device.Name)) yield return "Device: Name is required.";
            if (string.IsNullOrWhiteSpace(device.Host)) yield return $"{at}: Host is required.";
            if (device.Port is < 1 or > 65535) yield return $"{at}: Port must be 1–65535.";
            if (device.PollPeriod <= TimeSpan.Zero) yield return $"{at}: PollPeriod must be positive.";
            if (device.RequestTimeout <= TimeSpan.Zero) yield return $"{at}: RequestTimeout must be positive.";
            if (device.Tags.Count == 0) yield return $"{at}: at least one tag is required.";

            foreach (var tag in device.Tags)
            {
                if (string.IsNullOrWhiteSpace(tag.Name)) yield return $"{at}: a tag has no Name.";
                else if (!tagNames.Add(tag.Name)) yield return $"Tag '{tag.Name}' is configured twice.";
                if (!Enum.IsDefined(tag.Type)) yield return $"Tag '{tag.Name}': unknown Type.";
                if (!Enum.IsDefined(tag.WordOrder)) yield return $"Tag '{tag.Name}': unknown WordOrder.";
            }
        }
    }

    private static IEnumerable<string> OpcUaErrors(OpcUaOptions opcUa, HashSet<string> tagNames)
    {
        foreach (var server in opcUa.Servers)
        {
            var at = $"OPC UA server '{server.Name}'";
            if (string.IsNullOrWhiteSpace(server.Name)) yield return "OPC UA server: Name is required.";
            if (!Uri.TryCreate(server.EndpointUrl, UriKind.Absolute, out var url) || url.Scheme != "opc.tcp")
                yield return $"{at}: EndpointUrl must be an opc.tcp:// URL.";
            if (string.IsNullOrWhiteSpace(server.NamespaceUri)) yield return $"{at}: NamespaceUri is required.";
            if (server.PollPeriod <= TimeSpan.Zero) yield return $"{at}: PollPeriod must be positive.";
            if (server.RequestTimeout <= TimeSpan.Zero) yield return $"{at}: RequestTimeout must be positive.";
            if (server.Tags.Count == 0) yield return $"{at}: at least one tag is required.";

            foreach (var tag in server.Tags)
            {
                if (string.IsNullOrWhiteSpace(tag.Name)) yield return $"{at}: a tag has no Name.";
                else if (!tagNames.Add(tag.Name)) yield return $"Tag '{tag.Name}' is configured twice.";
                if (BrowsePathNames.Split(tag.BrowsePath) is null)
                    yield return $"Tag '{tag.Name}': BrowsePath must be names separated by '/', e.g. Turbines/WTG01/ActivePower.";
            }
        }
    }
}
