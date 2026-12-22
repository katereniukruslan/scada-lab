namespace ScadaLab.Acquisition.OpcUa;

/// <summary>The <c>Acquisition:OpcUa</c> section: OPC UA servers and the tags read from them (ADR-0034).</summary>
internal sealed class OpcUaOptions
{
    public List<OpcUaServerOptions> Servers { get; set; } = [];
}

/// <summary>
/// One OPC UA server, e.g. the turbine operator gateway. For polling it is one device: one link, one poll loop,
/// many tags.
/// </summary>
internal sealed class OpcUaServerOptions
{
    public string Name { get; set; } = "";

    /// <summary>The discovery URL, e.g. <c>opc.tcp://localhost:4840</c>; the client asks it for its endpoints.</summary>
    public string EndpointUrl { get; set; } = "";

    /// <summary>
    /// The namespace URI of the server's own nodes. Its index can differ between servers and restarts,
    /// so the configuration names the URI and the adapter looks the index up after connecting.
    /// </summary>
    public string NamespaceUri { get; set; } = "";

    public TimeSpan PollPeriod { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>How long to wait for a connection or an answer.</summary>
    public TimeSpan RequestTimeout { get; set; } = TimeSpan.FromSeconds(1);

    public List<OpcUaPointBinding> Tags { get; set; } = [];
}

/// <summary>An OPC UA point binding: which tag is read from which variable.</summary>
internal sealed class OpcUaPointBinding
{
    public string Name { get; set; } = "";

    public string Unit { get; set; } = "";

    /// <summary>
    /// The browse path from the Objects folder, names separated by <c>/</c>, every name in
    /// <see cref="OpcUaServerOptions.NamespaceUri"/>: e.g. <c>Turbines/WTG01/ActivePower</c>.
    /// The server's numeric NodeIds are not configured: the adapter resolves the path with the
    /// TranslateBrowsePathsToNodeIds service.
    /// </summary>
    public string BrowsePath { get; set; } = "";
}
