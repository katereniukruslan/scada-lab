using System.Globalization;

namespace ScadaLab.Simulator.Turbine;

/// <summary>
/// Steady-state power of a turbine as a table: wind speed → electrical power, read from a CSV file
/// and answered as a fraction of the table's rated power, so one table serves turbine types of any rating.
/// </summary>
/// <remarks>
/// Why a table and not a formula, and where the shipped table comes from: ADR-0030.
/// Between two rows the power is interpolated linearly. Outside the first and the last row the table has no data,
/// so a query there is a bug of the caller: the power curve stops the turbine outside cut-in…cut-out before it asks.
/// Design: parse, don't validate — the text is checked once, in <see cref="Parse"/>, and an instance exists only
/// in a valid state (sorted rows, power within rated), so <see cref="FractionOfRated"/> checks only its argument.
/// </remarks>
internal sealed class PowerTable
{
    private const string Header = "wind_ms,power_kw";
    private const string RatedPowerKey = "# rated_power_kw=";

    // The last row of the IEA table is 3,370.105 kW for a rated 3,370 kW: rounding in the solver, 0.003 % over.
    // A row may exceed rated power by this fraction; the answer is then capped at 1 (rated power is the limit).
    private const double OverRatedTolerance = 1e-4;

    private readonly Point[] _points;

    private PowerTable(double ratedPowerKw, Point[] points)
    {
        RatedPowerKw = ratedPowerKw;
        _points = points;
    }

    /// <summary>Rated power of the turbine the table was computed for, kW (the <c>rated_power_kw</c> line).</summary>
    public double RatedPowerKw { get; }

    /// <summary>Wind speed of the first row, m/s: the lowest speed the table answers for.</summary>
    public double MinWindMs => _points[0].WindMs;

    /// <summary>Wind speed of the last row, m/s: the highest speed the table answers for.</summary>
    public double MaxWindMs => _points[^1].WindMs;

    /// <summary>Path of a shipped table by name: <c>Turbine/PowerTables/&lt;name&gt;.csv</c> next to the program.</summary>
    /// <remarks>The .csproj copies the folder to the output, so the path works for the app and for the tests alike.</remarks>
    public static string PathOf(string name) =>
        Path.Combine(AppContext.BaseDirectory, "Turbine", "PowerTables", name + ".csv");

    /// <summary>Reads a power table from CSV text.</summary>
    /// <remarks>
    /// Format: comment lines start with <c>#</c>; one of them is <c># rated_power_kw=&lt;kW&gt;</c>; then the header
    /// <c>wind_ms,power_kw</c> and at least two rows. Numbers use a dot as the decimal separator whatever the
    /// culture of the machine, because the file is data, not text for a person.
    /// Preconditions checked here: rated power above 0; wind speeds not negative and strictly increasing;
    /// power not negative and at most rated power (plus a rounding tolerance).
    /// </remarks>
    /// <exception cref="FormatException">The text breaks the format; the message names the line.</exception>
    public static PowerTable Parse(string text)
    {
        ArgumentNullException.ThrowIfNull(text);

        double? ratedPowerKw = null;
        var headerSeen = false;
        var points = new List<Point>();

        var lines = text.Split('\n');
        for (var index = 0; index < lines.Length; index++)
        {
            var line = lines[index].Trim();
            var lineNumber = index + 1;

            if (line.StartsWith(RatedPowerKey, StringComparison.Ordinal))
            {
                ratedPowerKw = ParseNumber(line[RatedPowerKey.Length..], lineNumber);
                continue;
            }

            if (line.Length == 0 || line.StartsWith('#'))
            {
                continue;
            }

            if (!headerSeen)
            {
                if (line != Header)
                {
                    throw new FormatException($"Line {lineNumber}: expected the header '{Header}', found '{line}'.");
                }

                headerSeen = true;
                continue;
            }

            var fields = line.Split(',');
            if (fields.Length != 2)
            {
                throw new FormatException($"Line {lineNumber}: expected 2 fields, found {fields.Length}.");
            }

            var point = new Point(ParseNumber(fields[0], lineNumber), ParseNumber(fields[1], lineNumber));
            if (point.WindMs < 0 || point.PowerKw < 0)
            {
                throw new FormatException($"Line {lineNumber}: wind speed and power must not be negative.");
            }

            if (points.Count > 0 && point.WindMs <= points[^1].WindMs)
            {
                throw new FormatException($"Line {lineNumber}: wind speeds must increase from row to row.");
            }

            points.Add(point);
        }

        if (ratedPowerKw is not > 0)
        {
            throw new FormatException($"The table needs a '{RatedPowerKey}<kW>' line with a value above 0.");
        }

        if (points.Count < 2)
        {
            throw new FormatException($"The table needs at least 2 rows after the header, found {points.Count}.");
        }

        var limitKw = ratedPowerKw.Value * (1 + OverRatedTolerance);
        var overRated = points.FindIndex(p => p.PowerKw > limitKw);
        if (overRated >= 0)
        {
            throw new FormatException($"Row {overRated + 1}: {points[overRated].PowerKw} kW is above the rated {ratedPowerKw} kW.");
        }

        return new PowerTable(ratedPowerKw.Value, [.. points]);
    }

    /// <summary>Power at a wind speed as a fraction of rated power, from 0 to 1.</summary>
    /// <param name="windSpeedMs">Wind speed from <see cref="MinWindMs"/> to <see cref="MaxWindMs"/>, both included.</param>
    /// <exception cref="ArgumentOutOfRangeException">The wind speed is outside the table or not a number.</exception>
    public double FractionOfRated(double windSpeedMs)
    {
        if (double.IsNaN(windSpeedMs) || windSpeedMs < MinWindMs || windSpeedMs > MaxWindMs)
        {
            throw new ArgumentOutOfRangeException(
                nameof(windSpeedMs), windSpeedMs, $"The table covers {MinWindMs}…{MaxWindMs} m/s.");
        }

        // The first row at or above the wind speed. About 50 rows, once a second: a linear scan is fast enough
        // and easier to read than a binary search. It stops in range because windSpeedMs <= MaxWindMs.
        var upper = 0;
        while (_points[upper].WindMs < windSpeedMs)
        {
            upper++;
        }

        if (upper == 0)
        {
            return ToFraction(_points[0].PowerKw);
        }

        var (low, high) = (_points[upper - 1], _points[upper]);
        var share = (windSpeedMs - low.WindMs) / (high.WindMs - low.WindMs);
        return ToFraction(low.PowerKw + share * (high.PowerKw - low.PowerKw));
    }

    private double ToFraction(double powerKw) => Math.Min(powerKw / RatedPowerKw, 1.0);

    private static double ParseNumber(string text, int lineNumber) =>
        double.TryParse(text.Trim(), NumberStyles.Float, CultureInfo.InvariantCulture, out var value) && double.IsFinite(value)
            ? value
            : throw new FormatException($"Line {lineNumber}: '{text.Trim()}' is not a number.");

    private readonly record struct Point(double WindMs, double PowerKw);
}
