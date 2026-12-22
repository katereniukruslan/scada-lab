using ScadaLab.Acquisition.Modbus;
using ScadaLab.Acquisition.OpcUa;
using ScadaLab.Acquisition.Quality;

namespace ScadaLab.Acquisition.Configuration;

/// <summary>
/// The <c>Acquisition</c> section (architecture rule 4): rules shared by all protocols, then one subsection per protocol.
/// </summary>
/// <remarks>
/// Each protocol owns its settings (<c>Modbus</c>, <c>OpcUa</c>, later <c>Iec104</c>): a device address, registers and
/// word order mean nothing for another protocol, so they live in the adapter, not here.
/// </remarks>
internal sealed class AcquisitionOptions
{
    public const string SectionName = "Acquisition";

    public QualityOptions Quality { get; set; } = new();

    public ModbusOptions Modbus { get; set; } = new();

    public OpcUaOptions OpcUa { get; set; } = new();
}
