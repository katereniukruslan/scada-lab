namespace ScadaLab.TurbineGateway.Tests;

/// <summary>
/// The turbine protocol stays in its adapter (ADR-0034): a text check of the sources, like the SCADA's own (ADR-0013).
/// </summary>
public class ArchitectureTests
{
    [Fact]
    public void Only_the_Modbus_adapter_knows_the_Modbus_library() =>
        Assert.All(FilesWith("using FluentModbus"), file => Assert.StartsWith("Modbus/", file, StringComparison.Ordinal));

    [Fact]
    public void Polling_and_the_address_space_do_not_know_the_Modbus_adapter()
    {
        // GatewayOptions holds the adapter's settings and GatewayHost.cs registers it: the only two places outside.
        var users = FilesWith("ScadaLab.TurbineGateway.Modbus").Where(f => !f.StartsWith("Modbus/", StringComparison.Ordinal));

        Assert.Equal(["GatewayHost.cs", "GatewayOptions.cs"], users.Order(StringComparer.Ordinal));
    }

    private static IEnumerable<string> FilesWith(string text)
    {
        var project = Path.Combine(RepositoryRoot(), "gateway", "ScadaLab.TurbineGateway");
        return Directory.EnumerateFiles(project, "*.cs", SearchOption.AllDirectories)
            .Select(path => (Path: path, Name: Path.GetRelativePath(project, path).Replace('\\', '/')))
            .Where(f => !f.Name.StartsWith("bin/", StringComparison.Ordinal) && !f.Name.StartsWith("obj/", StringComparison.Ordinal))
            .Where(f => File.ReadAllText(f.Path).Contains(text, StringComparison.Ordinal))
            .Select(f => f.Name);
    }

    private static string RepositoryRoot()
    {
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            if (File.Exists(Path.Combine(dir.FullName, "ScadaLab.slnx")))
            {
                return dir.FullName;
            }
        }

        throw new InvalidOperationException("ScadaLab.slnx not found above the test output folder.");
    }
}
