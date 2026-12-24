using ScadaLab.Simulator.Ctl;
using ScadaLab.Simulator.ServicePort;

namespace ScadaLab.Simulator.Tests;

public class CtlCommandTests
{
    private static readonly DateTimeOffset T = new(2026, 12, 20, 11, 40, 2, TimeSpan.Zero);

    [Theory]
    [InlineData("ls", "ls", null, false)]
    [InlineData("status WTG03", "status", "WTG03", false)]
    [InlineData("FREEZE wtg03 --json", "freeze", "wtg03", true)]
    [InlineData("--json status", "status", null, true)]
    [InlineData("", "help", null, false)]          // no command: show the help
    public void Parses_command_then_turbine(string line, string verb, string? turbine, bool json)
    {
        var request = CtlCommand.Parse(Split(line));

        Assert.Equal(new CtlCommand.Request(verb, turbine, json), request);
    }

    [Theory]
    [InlineData("wind 26", null, 26.0)]
    [InlineData("wind WTG03 2.5", "WTG03", 2.5)]
    [InlineData("wind wtg03 AUTO", "wtg03", null)]
    public void Parses_wind_with_its_value_last(string line, string? turbine, double? ms)
    {
        Assert.Equal(new CtlCommand.Request("wind", turbine, false, ms), CtlCommand.Parse(Split(line)));
    }

    [Theory]
    [InlineData("wind")]                // no value
    [InlineData("wind WTG03")]          // the turbine is taken for the value: not a number
    [InlineData("wind WTG03 61")]       // out of range
    [InlineData("wind WTG03 26 x")]     // too many words
    [InlineData("wind -3")]             // reads as an option: refused
    public void Rejects_a_wind_it_cannot_hold(string line)
    {
        Assert.Throws<UsageException>(() => CtlCommand.Parse(Split(line)));
    }

    [Fact]
    public void Wind_message_and_table_show_a_held_wind()
    {
        var held = State() with { WindSpeedMs = 26, WindHeldMs = 26 };

        Assert.Contains("wind held at 26.0 m/s", CtlCommand.FormatWind(new ChangeDto(true, held), 26, T));
        Assert.Contains("already held", CtlCommand.FormatWind(new ChangeDto(false, held), 26, T));
        Assert.Contains("goes on from 26.0 m/s", CtlCommand.FormatWind(new ChangeDto(true, held with { WindHeldMs = null }), null, T));
        Assert.Contains("wind held at 26.0", CtlCommand.FormatTable([("WTG03", held)]).Split('\n')[1]);
    }

    [Fact]
    public void Power_takes_a_percentage_or_full_and_is_shown_as_a_fault()
    {
        Assert.Equal(new CtlCommand.Request("power", "WTG03", false, PowerPercent: 70), CtlCommand.Parse(["power", "WTG03", "70%"]));
        Assert.Equal(new CtlCommand.Request("power", null, false), CtlCommand.Parse(["power", "full"]));
        Assert.Throws<UsageException>(() => CtlCommand.Parse(["power", "WTG03", "100"]));
        Assert.Throws<UsageException>(() => CtlCommand.Parse(["power", "WTG03"]));

        var reduced = State() with { Faults = new FaultsDto(false, null, PowerPercent: 70) };
        Assert.Contains("set to 70 %", CtlCommand.FormatPower(new ChangeDto(true, reduced), 70, T));
        Assert.EndsWith("power 70 %", CtlCommand.FormatTable([("WTG03", reduced)]));
    }

    [Theory]
    [InlineData("stop WTG03")]          // unknown command
    [InlineData("ls WTG03")]            // ls takes no turbine
    [InlineData("status WTG03 WTG04")]  // one turbine at most
    [InlineData("status -v")]           // unknown option
    public void Rejects_what_it_cannot_do(string line)
    {
        Assert.Throws<UsageException>(() => CtlCommand.Parse(Split(line)));
    }

    [Fact]
    public void Offline_is_a_command_and_is_shown_next_to_a_freeze()
    {
        Assert.Equal(new CtlCommand.Request("offline", "WTG03", false), CtlCommand.Parse(["offline", "WTG03"]));

        var offline = State() with { Faults = new FaultsDto(false, null, Offline: true) };
        Assert.Contains("the Modbus port is closed", CtlCommand.FormatOffline(new ChangeDto(true, offline), on: true, T));
        Assert.EndsWith("already offline", CtlCommand.FormatOffline(new ChangeDto(false, offline), on: true, T));
        Assert.EndsWith("offline", CtlCommand.FormatTable([("WTG03", offline)]));
        Assert.EndsWith("offline", CtlCommand.FormatWatchLine(State() with { Faults = new FaultsDto(true, T, Offline: true) }, T));
    }

    [Fact]
    public void Freeze_message_tells_a_change_from_a_repeat()
    {
        var frozen = State() with { Faults = new FaultsDto(true, T) };

        Assert.Contains("freeze ON at heartbeat 415", CtlCommand.FormatFreeze(new ChangeDto(true, frozen), on: true, T));
        Assert.Contains("already frozen since", CtlCommand.FormatFreeze(new ChangeDto(false, frozen), on: true, T));
        Assert.EndsWith("not frozen", CtlCommand.FormatFreeze(new ChangeDto(false, State()), on: false, T));
    }

    [Fact]
    public void Table_marks_a_turbine_that_does_not_answer()
    {
        var table = CtlCommand.FormatTable([("WTG01", State()), ("WTG02", null)]).Split('\n');

        Assert.StartsWith("ID", table[0]);
        Assert.Contains("2430.1", table[1]);
        Assert.Contains("no answer", table[2]);
    }

    [Fact]
    public void Several_turbines_need_a_name_and_one_does_not()
    {
        var folder = Path.Combine(Path.GetTempPath(), "ctl-test-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(folder);
        var one = Path.Combine(folder, "WTG03.sock");
        File.WriteAllText(one, "");   // a plain file stands in for a socket: only its name is used here

        var sockets = new TurbineSockets(new ServicePortOptions { SocketPath = one }, configuredId: null);

        Assert.Equal(("WTG03", one), sockets.Resolve(null));
        Assert.Equal(("WTG03", one), sockets.Resolve("wtg03"));     // case ignored
        Assert.Throws<UsageException>(() => sockets.Resolve("WTG04"));
    }

    private static StateDto State() =>
        new("WTG03", "4.2MW", 4200, 7.94, 2430.12, 415, T, new FaultsDto(false, null));

    private static string[] Split(string line) => line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
}
