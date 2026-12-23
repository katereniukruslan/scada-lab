using System.Text.RegularExpressions;
using ScadaLab.TurbineGateway.Modbus;

namespace ScadaLab.TurbineGateway;

/// <summary>
/// Gateway settings, section <c>Gateway</c> in appsettings.json: what all protocols share, then one subsection per
/// turbine protocol, which its adapter owns.
/// </summary>
internal sealed partial class GatewayOptions
{
    public const string SectionName = "Gateway";

    /// <summary>
    /// TCP port of the OPC UA server. Cisco lists TCP 4840 among the ports opened between the turbine operator
    /// and the wind farm operator networks [Cisco Wind Farm 1.3].
    /// </summary>
    public int Port { get; set; } = 4840;

    /// <summary>Host name written into the endpoint URL that clients receive in GetEndpoints.</summary>
    public string Host { get; set; } = "localhost";

    /// <summary>How often each turbine is polled.</summary>
    public TimeSpan PollPeriod { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>How long one request (and a connect) may take before the turbine counts as not answering.</summary>
    public TimeSpan RequestTimeout { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>The turbines polled over Modbus TCP.</summary>
    public ModbusOptions Modbus { get; set; } = new();

    /// <summary>
    /// The turbines behind the gateway, whatever their protocol, in the order the address space lists them.
    /// A new protocol adds its turbines here.
    /// </summary>
    public IReadOnlyList<string> TurbineIds => Modbus.Turbines.Select(t => t.Id).ToList();

    public bool IsValid() =>
        Port is > 0 and <= 65535
        && !string.IsNullOrWhiteSpace(Host)
        && PollPeriod > TimeSpan.Zero
        && RequestTimeout > TimeSpan.Zero
        && Modbus.IsValid()
        && TurbineIds.Count > 0
        && TurbineIds.All(id => IdPattern().IsMatch(id))
        && TurbineIds.Distinct(StringComparer.OrdinalIgnoreCase).Count() == TurbineIds.Count;

    // The simulator's rule for a turbine id (TurbineOptions in the simulator): 1-32 letters, digits or '-'.
    [GeneratedRegex("^[A-Za-z0-9-]{1,32}$")]
    private static partial Regex IdPattern();
}
