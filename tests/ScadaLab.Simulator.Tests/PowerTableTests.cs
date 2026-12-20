using System.Globalization;
using ScadaLab.Simulator.Turbine;

namespace ScadaLab.Simulator.Tests;

public class PowerTableTests
{
    // A small table where every answer can be checked by hand: rated 1000 kW, three rows.
    private const string Small = """
        # rated_power_kw=1000
        wind_ms,power_kw
        4,100
        8,600
        12,1000
        """;

    private static PowerTable ShippedIeaTable() =>
        TestTurbines.IeaTable();

    [Theory]
    [InlineData(4.0, 0.1)]     // exactly the first row
    [InlineData(8.0, 0.6)]     // exactly a middle row
    [InlineData(12.0, 1.0)]    // exactly the last row
    [InlineData(6.0, 0.35)]    // halfway between 100 and 600 kW
    [InlineData(11.0, 0.9)]    // three quarters between 600 and 1000 kW
    public void FractionOfRated_returns_rows_and_interpolates_linearly_between_them(double windMs, double expected)
    {
        Assert.Equal(expected, PowerTable.Parse(Small).FractionOfRated(windMs), precision: 12);
    }

    [Theory]
    [InlineData(3.99)]           // below the first row: the table has no data there
    [InlineData(12.01)]          // above the last row
    [InlineData(double.NaN)]
    public void FractionOfRated_outside_the_table_throws_instead_of_guessing(double windMs)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => PowerTable.Parse(Small).FractionOfRated(windMs));
    }

    [Fact]
    public void The_shipped_IEA_table_has_the_range_and_rating_of_its_source()
    {
        var table = ShippedIeaTable();

        // ADR-0030: 3,370 kW, rows from 3 to 25 m/s.
        Assert.Equal(3370, table.RatedPowerKw);
        Assert.Equal(3.0, table.MinWindMs);
        Assert.Equal(25.0, table.MaxWindMs);
    }

    [Theory]
    [InlineData(3.0, 0.015318)]    // first row: 51.620 kW
    [InlineData(5.0, 0.131788)]    // 444.126 kW, interpolated
    [InlineData(7.5, 0.449606)]    // 1,515.173 kW: 45 % of rated, where our old cube gave 23 % (ADR-0030)
    [InlineData(9.812675, 1.0)]    // the first row at rated power
    [InlineData(25.0, 1.0)]        // last row, 3,370.105 kW: capped at rated
    public void The_shipped_IEA_table_answers_with_its_own_values(double windMs, double expected)
    {
        Assert.Equal(expected, ShippedIeaTable().FractionOfRated(windMs), precision: 6);
    }

    [Fact]
    public void FractionOfRated_never_exceeds_1_across_the_shipped_table()
    {
        var table = ShippedIeaTable();

        for (var wind = table.MinWindMs; wind <= table.MaxWindMs; wind += 0.05)
        {
            Assert.InRange(table.FractionOfRated(wind), 0.0, 1.0);
        }
    }

    [Fact]
    public void Parse_reads_dot_decimals_on_a_machine_with_a_comma_culture()
    {
        // In Polish (and Russian) culture the decimal separator is a comma: "7.5" read with the current culture fails.
        var original = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("pl-PL");
        try
        {
            var table = PowerTable.Parse("# rated_power_kw=1000.5\nwind_ms,power_kw\n3.5,10.25\n4.5,20.75\n");
            Assert.Equal(1000.5, table.RatedPowerKw);
            Assert.Equal(3.5, table.MinWindMs);
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }
    }

    [Theory]
    [InlineData("wind_ms,power_kw\n4,100\n8,600\n", "rated_power_kw")]                                  // no rated power
    [InlineData("# rated_power_kw=0\nwind_ms,power_kw\n4,100\n8,600\n", "rated_power_kw")]               // rated power 0
    [InlineData("# rated_power_kw=1000\n4,100\n8,600\n", "header")]                                       // no header
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,100\n", "at least 2 rows")]                   // one row
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n8,600\n4,100\n", "increase")]                   // unsorted
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,100\n4,200\n", "increase")]                   // repeated wind speed
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,-1\n8,600\n", "negative")]                    // negative power
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,100\n8,1200\n", "above the rated")]          // power over rated
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,100\n8,abc\n", "not a number")]               // not a number
    [InlineData("# rated_power_kw=1000\nwind_ms,power_kw\n4,100,1\n8,600\n", "2 fields")]                 // extra field
    public void Parse_rejects_a_broken_table_and_says_what_is_wrong(string text, string messagePart)
    {
        var error = Assert.Throws<FormatException>(() => PowerTable.Parse(text));
        Assert.Contains(messagePart, error.Message);
    }

    [Fact]
    public void Parse_accepts_windows_line_endings_and_comments()
    {
        var table = PowerTable.Parse("# source: test\r\n# rated_power_kw=1000\r\n\r\nwind_ms,power_kw\r\n4,100\r\n8,600\r\n");

        Assert.Equal(0.6, table.FractionOfRated(8.0), precision: 12);
    }
}
