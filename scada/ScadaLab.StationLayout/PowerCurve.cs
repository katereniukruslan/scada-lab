namespace ScadaLab.StationLayout;

/// <summary>The power a turbine should give at a wind speed, from the data of its type (ADR-0030, ADR-0040).</summary>
/// <remarks>
/// Not the curve of the simulator: that is the equipment, this is what the SCADA has been told about it (ADR-0039).
/// Steady state only: gusts, air density, wake and the restart wind speed after a storm stop are not in it.
/// </remarks>
public sealed class PowerCurve
{
    private readonly double _cutInMs;
    private readonly double _cutOutMs;
    private readonly (double WindSpeedMs, double PowerKw)[] _points;

    internal PowerCurve(WindTurbineTypeOptions type)
    {
        _cutInMs = type.CutInWindSpeedMs;
        _cutOutMs = type.CutOutWindSpeedMs;
        _points = type.PowerCurve.Select(p => (p.WindSpeedMs, p.PowerKw)).ToArray();
    }

    /// <summary>Expected active power, kW: 0 below cut-in and from cut-out, between two points a straight line.</summary>
    /// <param name="windSpeedMs">A finite number. A sensor may give a value slightly below 0: that is no wind.</param>
    public double ExpectedPowerKw(double windSpeedMs)
    {
        if (!double.IsFinite(windSpeedMs))
        {
            throw new ArgumentOutOfRangeException(nameof(windSpeedMs), windSpeedMs, "Wind speed must be a finite number.");
        }

        if (windSpeedMs < _cutInMs || windSpeedMs >= _cutOutMs) return 0;

        // In range: the validator checked that the points cover cut-in to cut-out.
        var upper = Math.Max(1, Array.FindIndex(_points, p => p.WindSpeedMs >= windSpeedMs));
        var (low, high) = (_points[upper - 1], _points[upper]);
        return low.PowerKw + (windSpeedMs - low.WindSpeedMs) / (high.WindSpeedMs - low.WindSpeedMs) * (high.PowerKw - low.PowerKw);
    }
}

/// <summary>A turbine with what it should give.</summary>
/// <param name="Id">The device name in its tags.</param>
/// <param name="RatedPowerKw">Rated active power, kW.</param>
/// <param name="MaxPowerKw">The most it may give for a short time, kW.</param>
/// <param name="Curve">The power curve of its type.</param>
public sealed record TurbinePowerCurve(string Id, double RatedPowerKw, double MaxPowerKw, PowerCurve Curve);

/// <summary>The turbines of the station for other modules of the server; not part of the REST contract, no screen reads it.</summary>
public sealed record TurbinePowerCurves(IReadOnlyList<TurbinePowerCurve> Turbines)
{
    internal static TurbinePowerCurves From(StationLayoutOptions options)
    {
        var types = options.WindTurbineTypes.ToDictionary(t => t.Id, t => (t.RatedPowerKw, t.MaxPowerKw, Curve: new PowerCurve(t)), StringComparer.Ordinal);
        return new(options.Feeders.SelectMany(f => f.WindTurbines)
            .Select(t => new TurbinePowerCurve(t.Id, types[t.Type].RatedPowerKw, types[t.Type].MaxPowerKw, types[t.Type].Curve)).ToArray());
    }
}
