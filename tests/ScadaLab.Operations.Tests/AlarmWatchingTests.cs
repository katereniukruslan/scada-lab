using System.Runtime.CompilerServices;
using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using ScadaLab.Acquisition;
using ScadaLab.StationLayout;

namespace ScadaLab.Operations.Tests;

/// <summary>The module as the server starts it: settings, registrations, the worker with a real clock, the file.</summary>
public sealed class AlarmWatchingTests
{
    [Fact]
    public async Task A_started_module_writes_an_alarm_into_its_file()
    {
        var folder = Directory.CreateTempSubdirectory("scada-lab-watching-");
        var file = Path.Combine(folder.FullName, "data", "alarms.db");
        var builder = Host.CreateApplicationBuilder(new HostApplicationBuilderSettings { DisableDefaults = true });
        builder.Configuration
            .AddJsonFile(Path.Combine(AppContext.BaseDirectory, "settings", "appsettings.Farm.json"))
            .AddInMemoryCollection([new("Operations:Alarms:File", file)]);
        builder.Services.AddSingleton<ITagValues, OneTurbineAboveMaximum>().AddSingleton<ICalculatedTags, Nowhere>()
            .AddStationLayout(builder.Configuration).AddOperations(builder.Configuration).AddAlarmWatching();

        using (var host = builder.Build())
        {
            await host.StartAsync();
            for (var attempt = 0; attempt < 100 && Lines(file) == 0; attempt++) await Task.Delay(100);
            await host.StopAsync();
        }

        Assert.Equal(1, Lines(file));
        SqliteConnection.ClearAllPools(); // Lets go of the file.
        folder.Delete(recursive: true);
    }

    private static long Lines(string file)
    {
        if (!File.Exists(file)) return 0;

        try
        {
            using var connection = new SqliteConnection($"Data Source={file};Mode=ReadOnly;Pooling=False");
            connection.Open();
            using var command = connection.CreateCommand();
            command.CommandText = "SELECT count(*) FROM Transitions WHERE Alarm = 'WTG05.OverPower' AND Transition = 'Raised'";
            return (long)command.ExecuteScalar()!;
        }
        catch (SqliteException)
        {
            return 0; // The table is not there yet.
        }
    }

    private sealed class OneTurbineAboveMaximum : ITagValues
    {
        public TagSnapshot Snapshot()
        {
            var now = DateTimeOffset.UtcNow;
            TagValue Tag(string name, double value, string unit) => new(name, value, unit, "Gateway", DataQuality.Good, QualityReason.None, now, now);
            return new(1, [Tag("WTG05.ActivePower", 5000, "kW"), Tag("WTG05.OverPower", 2, "")]);
        }

        public async IAsyncEnumerable<IReadOnlyList<TagChange>> Changes(
            TimeSpan window, [EnumeratorCancellation] CancellationToken cancellationToken)
        {
            await Task.Delay(Timeout.Infinite, cancellationToken);
            yield break;
        }
    }

    private sealed class Nowhere : ICalculatedTags
    {
        public void Set(TagValue value)
        {
        }
    }
}
