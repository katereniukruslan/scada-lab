namespace ScadaLab.Acquisition.OpcUa;

/// <summary>Checks the <c>Acquisition:OpcUa</c> section: the adapter owns its settings and their rules (ADR-0013).</summary>
internal static class OpcUaOptionsRules
{
    /// <summary>Lists every problem of the section.</summary>
    /// <param name="opcUa">The section.</param>
    /// <param name="tagNames">The tag names of the protocols checked before; this one adds its own.</param>
    public static IEnumerable<string> Errors(OpcUaOptions opcUa, HashSet<string> tagNames)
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
            if (server.HeartbeatName is { } heartbeat && BrowsePathNames.Split(heartbeat) is not [_])
                yield return $"{at}: HeartbeatName must be one browse name, e.g. Heartbeat.";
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
