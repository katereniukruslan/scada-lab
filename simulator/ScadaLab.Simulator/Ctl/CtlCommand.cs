using System.Globalization;
using System.Net.Sockets;
using System.Text.Json;
using ScadaLab.Simulator.Faults;
using ScadaLab.Simulator.ServicePort;
using ScadaLab.Simulator.Weather;

namespace ScadaLab.Simulator.Ctl;

/// <summary>
/// <c>ScadaLab.Simulator ctl &lt;command&gt; [turbine] [--json]</c>: the terminal client of the service port (ADR-0032).
/// Grammar "command, then turbine", the same as <c>field</c> in the network lab.
/// </summary>
/// <remarks>
/// Design: functional core, imperative shell. Parsing (<see cref="Parse"/>) and formatting are pure functions with
/// tests; <see cref="RunAsync"/> only connects them to sockets, the clock and the console.
/// </remarks>
internal static class CtlCommand
{
    public const string Usage = """
        Usage: sim <command> [turbine] [--json]

          ls                  every running turbine on this machine, one line each
          status [turbine]    the state of one turbine
          freeze [turbine]    freeze the controller logic: registers keep their values, Modbus still answers (S-03)
          unfreeze [turbine]  let the logic run again
          offline [turbine]   close the Modbus port: the turbine is lost for the SCADA, but runs on
          online [turbine]    open it again
          power [turbine] <%|full>
                              make less or more than the power the wind gives, 0 to 130 %, or just that again
          wind [turbine] <m/s|auto>
                              hold the wind at a speed (a storm above cut-out, 25 m/s; a calm below cut-in, 3 m/s),
                              or give it back to the wind model, which goes on from there
          watch [turbine]     one line a second until Ctrl+C
          help                this text

        A turbine is named by its id (WTG03, case ignored). Without one: the only turbine that runs.
        --json prints what the service port answers, for scripts.
        Sockets: /tmp/scadalab-sim/<id>.sock, or Simulator__ServicePort__SocketPath.
        """;

    private static readonly string[] Verbs = ["ls", "status", "freeze", "unfreeze", "offline", "online", "power", "wind", "watch", "help"];

    /// <summary>A parsed command line. <paramref name="WindMs"/>: for <c>wind</c>, the speed to hold; null means auto. <paramref name="PowerPercent"/>: for <c>power</c>; null means full.</summary>
    public sealed record Request(string Verb, string? Turbine, bool Json, double? WindMs = null, double? PowerPercent = null);

    /// <summary>Parses the arguments after <c>ctl</c>. Throws <see cref="UsageException"/> with a message for a person.</summary>
    public static Request Parse(IReadOnlyList<string> args)
    {
        var json = args.Contains("--json");
        var words = args.Where(a => a != "--json").ToList();
        if (words.FirstOrDefault(w => w.StartsWith('-')) is { } unknown)
        {
            throw new UsageException($"unknown option '{unknown}'");
        }

        if (words.Count == 0)
        {
            return new Request("help", null, json);
        }

        var verb = words[0].ToLowerInvariant();
        if (!Verbs.Contains(verb))
        {
            throw new UsageException($"unknown command '{words[0]}'");
        }

        if (verb == "wind")
        {
            // wind [turbine] <m/s|auto>: the value is the last word, the turbine the optional one before it.
            if (words.Count is < 2 or > 3)
            {
                throw new UsageException("usage: wind [turbine] <m/s|auto>");
            }

            return new Request(verb, words.Count == 3 ? words[1] : null, json, ParseWind(words[^1]));
        }

        if (verb == "power")
        {
            if (words.Count is < 2 or > 3)
            {
                throw new UsageException("usage: power [turbine] <%|full>");
            }

            return new Request(verb, words.Count == 3 ? words[1] : null, json, PowerPercent: ParsePower(words[^1]));
        }

        var maxWords = verb is "ls" or "help" ? 1 : 2;
        if (words.Count > maxWords)
        {
            throw new UsageException($"'{verb}' takes {(maxWords == 1 ? "no turbine" : "one turbine at most")}");
        }

        return new Request(verb, words.ElementAtOrDefault(1), json);
    }

    private static double? ParseWind(string word)
    {
        if (word.Equals("auto", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return double.TryParse(word, NumberStyles.Float, CultureInfo.InvariantCulture, out var ms) && WindOverride.IsValid(ms)
            ? ms
            : throw new UsageException($"wind takes a speed from 0 to {WindOverride.MaxMs} m/s or 'auto', got '{word}'");
    }

    private static double? ParsePower(string word)
    {
        if (word.Equals("full", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        return double.TryParse(word.TrimEnd('%'), NumberStyles.Float, CultureInfo.InvariantCulture, out var percent) && FaultSwitches.IsValidPower(percent)
            ? percent
            : throw new UsageException($"power takes a percentage from 0 to 130 except 100, or 'full', got '{word}'");
    }

    /// <summary>Runs one command. Exit codes: 0 done, 1 wrong usage, 2 the turbine did not answer.</summary>
    public static async Task<int> RunAsync(IReadOnlyList<string> args, IConfiguration configuration, TextWriter output, TextWriter error)
    {
        Request request;
        try
        {
            request = Parse(args);
        }
        catch (UsageException e)
        {
            await error.WriteLineAsync($"sim: {e.Message}\n\n{Usage}");
            return 1;
        }

        if (request.Verb == "help")
        {
            await output.WriteLineAsync(Usage);
            return 0;
        }

        var sockets = new TurbineSockets(
            configuration.GetSection(ServicePortOptions.SectionName).Get<ServicePortOptions>() ?? new(),
            configuration["Simulator:Turbine:Id"]);
        try
        {
            if (request.Verb == "ls")
            {
                return await ListAsync(sockets, request.Json, output);
            }

            var (id, path) = sockets.Resolve(request.Turbine);
            using var client = new ServicePortClient(path);
            switch (request.Verb)
            {
                case "status":
                    var state = await client.StateAsync();
                    await output.WriteLineAsync(request.Json ? ToJson(state) : FormatStatus(state, path));
                    return 0;
                case "freeze" or "unfreeze":
                    var change = await client.SwitchAsync("freeze", on: request.Verb == "freeze");
                    await output.WriteLineAsync(request.Json ? ToJson(change) : FormatFreeze(change, request.Verb == "freeze", DateTimeOffset.Now));
                    return 0;
                case "offline" or "online":
                    var link = await client.SwitchAsync("offline", on: request.Verb == "offline");
                    await output.WriteLineAsync(request.Json ? ToJson(link) : FormatOffline(link, request.Verb == "offline", DateTimeOffset.Now));
                    return 0;
                case "power":
                    var power = await client.PowerAsync(request.PowerPercent);
                    await output.WriteLineAsync(request.Json ? ToJson(power) : FormatPower(power, request.PowerPercent, DateTimeOffset.Now));
                    return 0;
                case "wind":
                    var windChange = await client.WindAsync(request.WindMs);
                    await output.WriteLineAsync(request.Json ? ToJson(windChange) : FormatWind(windChange, request.WindMs, DateTimeOffset.Now));
                    return 0;
                default: // watch
                    return await WatchAsync(client, id, output);
            }
        }
        catch (UsageException e)
        {
            await error.WriteLineAsync($"sim: {e.Message}");
            return 1;
        }
        catch (Exception e) when (e is HttpRequestException or SocketException or TaskCanceledException)
        {
            await error.WriteLineAsync($"sim: no answer from the service port: {e.Message}");
            return 2;
        }
    }

    // ---------- commands ----------

    private static async Task<int> ListAsync(TurbineSockets sockets, bool json, TextWriter output)
    {
        var found = sockets.All();
        if (found.Count == 0)
        {
            await output.WriteLineAsync($"no turbine runs: no sockets in {ServicePortOptions.DefaultDirectory}");
            return 0;
        }

        // Ask every turbine at once and wait for all answers: a farm of 100 takes as long as its slowest turbine.
        var answers = await Task.WhenAll(found.Select(async Task<(string Id, StateDto? State)> (t) =>
        {
            using var client = new ServicePortClient(t.Path);
            try
            {
                return (t.Id, await client.StateAsync());
            }
            catch (Exception e) when (e is HttpRequestException or SocketException or TaskCanceledException)
            {
                return (t.Id, null);
            }
        }));

        await output.WriteLineAsync(json
            ? ToJson(answers.Select(a => a.State))
            : FormatTable([.. answers.Select(a => (a.Id, a.State))]));
        return 0;
    }

    private static async Task<int> WatchAsync(ServicePortClient client, string id, TextWriter output)
    {
        using var stop = new CancellationTokenSource();
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;   // stop the loop, not the process
            stop.Cancel();
        };

        await output.WriteLineAsync($"{id}, one line a second; Ctrl+C stops");
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
        do
        {
            string line;
            try
            {
                line = FormatWatchLine(await client.StateAsync(stop.Token), DateTimeOffset.Now);
            }
            catch (Exception e) when (e is HttpRequestException or SocketException || (e is TaskCanceledException && !stop.IsCancellationRequested))
            {
                line = $"{Clock(DateTimeOffset.Now)}  no answer";
            }
            catch (OperationCanceledException)
            {
                break;
            }

            await output.WriteLineAsync(line);
        }
        while (await WaitAsync(timer, stop.Token));

        return 0;
    }

    private static async Task<bool> WaitAsync(PeriodicTimer timer, CancellationToken token)
    {
        try
        {
            return await timer.WaitForNextTickAsync(token);
        }
        catch (OperationCanceledException)
        {
            return false;
        }
    }

    // ---------- formatting: pure ----------

    public static string FormatTable(IReadOnlyList<(string Id, StateDto? State)> rows)
    {
        var lines = new List<string> { $"{"ID",-8}{"TYPE",-8}{"WIND m/s",10}{"POWER kW",11}{"HB",7}  FAULTS, HELD" };
        foreach (var (id, s) in rows)
        {
            lines.Add(s is null
                ? $"{id,-8}{"-",-8}{"-",10}{"-",11}{"-",7}  no answer (a socket left by a killed process?)"
                : $"{s.Id,-8}{s.Type,-8}{Number(s.WindSpeedMs),10}{Number(s.ActivePowerKw),11}{s.Heartbeat?.ToString(CultureInfo.InvariantCulture) ?? "-",7}  {Notes(s)}");
        }

        return string.Join('\n', lines);
    }

    public static string FormatStatus(StateDto s, string socketPath) => string.Join('\n',
        $"{s.Id} ({s.Type}, rated {Number(s.RatedPowerKw, "F0")} kW)",
        $"  wind          {Number(s.WindSpeedMs)} m/s{(s.WindHeldMs is null ? "" : $" (held by hand at {Number(s.WindHeldMs)}; wind {s.Id} auto gives it back)")}",
        $"  active power  {Number(s.ActivePowerKw)} kW",
        $"  heartbeat     {s.Heartbeat?.ToString(CultureInfo.InvariantCulture) ?? "-"}",
        $"  published     {(s.PublishedAt is { } at ? Clock(at) : "-")}",
        $"  faults        {FaultsText(s.Faults)}",
        $"  socket        {socketPath}");

    public static string FormatFreeze(ChangeDto change, bool on, DateTimeOffset now)
    {
        var s = change.State;
        return (on, change.Changed) switch
        {
            (true, true) => $"{Clock(now)} {s.Id}: freeze ON at heartbeat {s.Heartbeat} (registers keep their values, Modbus still answers)",
            (true, false) => $"{s.Id}: already frozen since {(s.Faults.FrozenSince is { } since ? Clock(since) : "?")}",
            (false, true) => $"{Clock(now)} {s.Id}: freeze OFF at heartbeat {s.Heartbeat} (the logic runs again)",
            (false, false) => $"{s.Id}: not frozen",
        };
    }

    public static string FormatOffline(ChangeDto change, bool on, DateTimeOffset now)
    {
        var id = change.State.Id;
        return (on, change.Changed) switch
        {
            (true, true) => $"{Clock(now)} {id}: offline (the Modbus port is closed, the turbine runs on)",
            (true, false) => $"{id}: already offline",
            (false, true) => $"{Clock(now)} {id}: online (the Modbus port listens again)",
            (false, false) => $"{id}: already online",
        };
    }

    public static string FormatPower(ChangeDto change, double? percent, DateTimeOffset now)
    {
        var id = change.State.Id;
        return (percent, change.Changed) switch
        {
            ({ } p, true) => $"{Clock(now)} {id}: power set to {Number(p, "0.#")} % of what the wind gives (from the next tick)",
            ({ } p, false) => $"{id}: power already set to {Number(p, "0.#")} %",
            (null, true) => $"{Clock(now)} {id}: full power again (from the next tick)",
            (null, false) => $"{id}: power is full already",
        };
    }

    public static string FormatWind(ChangeDto change, double? heldMs, DateTimeOffset now)
    {
        var s = change.State;
        return (heldMs, change.Changed) switch
        {
            ({ } ms, true) => $"{Clock(now)} {s.Id}: wind held at {Number(ms)} m/s (power follows at the next tick)",
            ({ } ms, false) => $"{s.Id}: wind already held at {Number(ms)} m/s",
            (null, true) => $"{Clock(now)} {s.Id}: wind back to the model, which goes on from {Number(s.WindSpeedMs)} m/s",
            (null, false) => $"{s.Id}: wind already follows the model",
        };
    }

    public static string FormatWatchLine(StateDto s, DateTimeOffset now) =>
        $"{Clock(now)}  wind {Number(s.WindSpeedMs),5} m/s  power {Number(s.ActivePowerKw),7} kW  hb {s.Heartbeat,5}  {Notes(s)}";

    // The last column: controller faults, then a wind held by hand (the weather, not a fault, but as important to see).
    private static string Notes(StateDto s)
    {
        var notes = new List<string>();
        if (s.Faults.Frozen || s.Faults.Offline || s.Faults.PowerPercent is not null)
        {
            notes.Add(FaultsText(s.Faults));
        }

        if (s.WindHeldMs is { } held)
        {
            notes.Add($"wind held at {Number(held)}");
        }

        return notes.Count == 0 ? "-" : string.Join(", ", notes);
    }

    private static string FaultsText(FaultsDto f)
    {
        var frozen = f.FrozenSince is { } since ? $"frozen since {Clock(since)}" : "frozen";
        var faults = new List<string>();
        if (f.Frozen) faults.Add(frozen);
        if (f.Offline) faults.Add("offline");
        if (f.PowerPercent is { } percent) faults.Add($"power {Number(percent, "0.#")} %");
        return faults.Count == 0 ? "-" : string.Join(", ", faults);
    }

    private static string Number(double? value, string format = "F1") =>
        value?.ToString(format, CultureInfo.InvariantCulture) ?? "-";

    // UTC with a Z: one clock for the simulator's messages, the field CLI and its journal, as a SCADA stores events.
    private static string Clock(DateTimeOffset t) => t.ToUniversalTime().ToString("HH:mm:ss'Z'", CultureInfo.InvariantCulture);

    private static readonly JsonSerializerOptions IndentedJson = new(ServicePortClient.Json) { WriteIndented = true };

    private static string ToJson<T>(T value) => JsonSerializer.Serialize(value, IndentedJson);
}

/// <summary>A command line the user has to fix; the message says how.</summary>
internal sealed class UsageException(string message) : Exception(message);
