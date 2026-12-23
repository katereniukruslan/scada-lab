namespace ScadaLab.Acquisition.Modbus;

/// <summary>Checks the <c>Acquisition:Modbus</c> section: the adapter owns its settings and their rules (ADR-0013).</summary>
internal static class ModbusOptionsRules
{
    /// <summary>Lists every problem of the section.</summary>
    /// <param name="modbus">The section.</param>
    /// <param name="tagNames">The tag names of the protocols checked before; this one adds its own.</param>
    public static IEnumerable<string> Errors(ModbusOptions modbus, HashSet<string> tagNames)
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
}
