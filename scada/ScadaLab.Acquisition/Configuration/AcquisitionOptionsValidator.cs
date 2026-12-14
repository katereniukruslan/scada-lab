using Microsoft.Extensions.Options;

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

        var devices = options.Modbus.Devices;
        if (devices.Count == 0)
        {
            yield return "Modbus:Devices: at least one device is required.";
        }

        var tagNames = new HashSet<string>(StringComparer.Ordinal);
        foreach (var device in devices)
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
}
