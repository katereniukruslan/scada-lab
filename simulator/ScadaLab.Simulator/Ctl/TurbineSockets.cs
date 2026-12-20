using ScadaLab.Simulator.ServicePort;

namespace ScadaLab.Simulator.Ctl;

/// <summary>Finds the service port sockets of the turbines on this machine (or in this container).</summary>
/// <param name="options">The service port settings; an explicit <see cref="ServicePortOptions.SocketPath"/> names one socket.</param>
/// <param name="configuredId">
/// <c>Simulator:Turbine:Id</c> if set, e.g. from the environment of a turbine container; null otherwise.
/// </param>
internal sealed class TurbineSockets(ServicePortOptions options, string? configuredId)
{
    /// <summary>Every socket found, sorted by turbine id; the id is the file name without <c>.sock</c>.</summary>
    public IReadOnlyList<(string Id, string Path)> All()
    {
        if (options.SocketPath is { } explicitPath)
        {
            return File.Exists(explicitPath) ? [(configuredId ?? Path.GetFileNameWithoutExtension(explicitPath), explicitPath)] : [];
        }

        if (!Directory.Exists(ServicePortOptions.DefaultDirectory))
        {
            return [];
        }

        return Directory.EnumerateFiles(ServicePortOptions.DefaultDirectory, "*.sock")
            .Select(path => (Id: Path.GetFileNameWithoutExtension(path), Path: path))
            .OrderBy(t => t.Id, StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    /// <summary>The socket of the named turbine, or of the only one when no name is given.</summary>
    /// <exception cref="UsageException">No such turbine, none at all, or several and no name.</exception>
    public (string Id, string Path) Resolve(string? turbine)
    {
        var all = All();
        if (turbine is not null)
        {
            // Ids are typed in any case (wtg03), files keep the case of the configuration (WTG03.sock).
            var match = all.Where(t => string.Equals(t.Id, turbine, StringComparison.OrdinalIgnoreCase)).ToList();
            return match.Count == 1
                ? match[0]
                : throw new UsageException($"no turbine {turbine} runs here{Running(all)}");
        }

        return all.Count switch
        {
            1 => all[0],
            0 => throw new UsageException($"no turbine runs here: no sockets in {ServicePortOptions.DefaultDirectory}"),
            _ when configuredId is not null && all.Any(t => t.Id == configuredId) => all.First(t => t.Id == configuredId),
            _ => throw new UsageException($"several turbines run, name one{Running(all)}"),
        };
    }

    private static string Running(IReadOnlyList<(string Id, string Path)> all) =>
        all.Count == 0 ? "" : $" (running: {string.Join(", ", all.Select(t => t.Id))})";
}
