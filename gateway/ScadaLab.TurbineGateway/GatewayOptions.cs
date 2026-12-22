using System.Text.RegularExpressions;

namespace ScadaLab.TurbineGateway;

/// <summary>Gateway settings, section <c>Gateway</c> in appsettings.json.</summary>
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

    /// <summary>How long one Modbus request (and a connect) may take before the turbine counts as not answering.</summary>
    public TimeSpan RequestTimeout { get; set; } = TimeSpan.FromSeconds(1);

    /// <summary>Where the turbine controller keeps its values: the same map for every turbine (docs/modbus-map.md).</summary>
    public RegisterOptions Registers { get; set; } = new();

    /// <summary>The turbines behind the gateway, in the order the address space lists them.</summary>
    public List<TurbineOptions> Turbines { get; set; } = [];

    public bool IsValid() =>
        Port is > 0 and <= 65535
        && !string.IsNullOrWhiteSpace(Host)
        && PollPeriod > TimeSpan.Zero
        && RequestTimeout > TimeSpan.Zero
        && Turbines.Count > 0
        && Turbines.All(t => t.IsValid())
        && Turbines.Select(t => t.Id).Distinct(StringComparer.OrdinalIgnoreCase).Count() == Turbines.Count;

    /// <summary>The register map of the turbine controller.</summary>
    internal sealed class RegisterOptions
    {
        /// <summary>The Unit Identifier the controller answers to.</summary>
        public byte UnitId { get; set; } = 1;

        /// <summary>0-based protocol address of the float32 active power, kW (HR 40001–40002).</summary>
        public ushort ActivePowerAddress { get; set; }

        /// <summary>Word order of the float32: the high word in the lower register (ABCD), ADR-0001.</summary>
        public bool HighWordFirst { get; set; } = true;
    }

    /// <summary>One turbine controller the gateway polls over Modbus TCP.</summary>
    internal sealed class TurbineOptions
    {
        /// <summary>Turbine id, the same as the simulator's (WTG01): it becomes a browse name in the address space.</summary>
        public string Id { get; set; } = "";

        public string ModbusHost { get; set; } = "localhost";

        public int ModbusPort { get; set; } = 5020;

        public bool IsValid() =>
            IdPattern().IsMatch(Id) && !string.IsNullOrWhiteSpace(ModbusHost) && ModbusPort is > 0 and <= 65535;
    }

    // The simulator's rule for a turbine id (TurbineOptions in the simulator): 1-32 letters, digits or '-'.
    [GeneratedRegex("^[A-Za-z0-9-]{1,32}$")]
    private static partial Regex IdPattern();
}
