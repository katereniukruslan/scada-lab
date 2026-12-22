using Opc.Ua;

namespace ScadaLab.TurbineGateway.OpcUa;

/// <summary>Writes value, status and source timestamp of one variable, and notifies subscribed clients.</summary>
/// <remarks>
/// The stack's own handle (IValueUpdater from Bind) takes a typed value only, so it cannot publish a Bad status
/// with a NULL value, which OPC UA requires [UA Part 4 7.11]; a nullable type is not supported by it (stack 2.0.4,
/// FluentVariant.ToVariant throws BadNotSupported). This class uses the same recipe as the stack's ValueUpdater:
/// set the attributes, then ClearChangeMasks, under one lock.
/// </remarks>
internal sealed class VariableWriter(BaseVariableState variable, ISystemContext context)
{
    private readonly Lock _lock = new();

    /// <summary>Publishes a value; <paramref name="value"/> is null exactly when the status is not Good or Uncertain.</summary>
    public void Write(double? value, StatusCode status, DateTime sourceTimestamp)
    {
        lock (_lock)
        {
            variable.Value = value is { } v ? new Variant(v) : Variant.Null;
            variable.StatusCode = status;
            variable.Timestamp = sourceTimestamp;
            variable.ClearChangeMasks(context, includeChildren: false);
        }
    }
}
