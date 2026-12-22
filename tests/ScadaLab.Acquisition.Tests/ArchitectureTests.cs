using System.Text.RegularExpressions;

namespace ScadaLab.Acquisition.Tests;

/// <summary>
/// The dependency rules inside the acquisition module (ADR-0013, "Inside Acquisition"). The compiler checks the
/// boundary of the project; these tests check the boundaries between its folders, which the compiler does not see.
/// </summary>
/// <remarks>
/// A text check of the sources, without extra packages: it reads <c>using ScadaLab.Acquisition.X</c> and fully
/// qualified <c>ScadaLab.Acquisition.X.</c> references. It does not see a short qualified name such as
/// <c>Polling.TagStore</c> written inside the module; that style is not used here. A package such as
/// ArchUnitNET could check compiled types instead — a decision for when a second protocol arrives.
/// </remarks>
public partial class ArchitectureTests
{
    private const string Root = "(root)";

    // Which folders each folder may depend on. Everything may use the public contract in the root folder.
    // Arrows point one way: composition → configuration → adapter → polling (port) → quality (core) → contract.
    // Delivery adapters (REST, SignalR) see only the public port ITagValues in the root: no store, no protocol.
    private static readonly Dictionary<string, string[]> Allowed = new()
    {
        [Root] = [],
        ["Api"] = [],
        ["Quality"] = [],
        ["Polling"] = ["Quality"],
        ["Modbus"] = ["Polling", "Quality"],
        ["OpcUa"] = ["Polling", "Quality"],
        ["Configuration"] = ["Modbus", "OpcUa", "Quality"],
    };

    // The module's composition root knows every part, by design.
    private const string CompositionRoot = "AcquisitionServiceCollectionExtensions.cs";

    [Fact]
    public void Every_folder_has_a_rule()
    {
        var folders = SourceFiles().Select(f => f.Folder).Distinct();

        Assert.All(folders, folder => Assert.True(Allowed.ContainsKey(folder), $"No dependency rule for folder '{folder}'."));
    }

    [Fact]
    public void Folders_depend_only_on_what_their_rule_allows()
    {
        var violations =
            from file in SourceFiles()
            where file.Name != CompositionRoot && Allowed.ContainsKey(file.Folder)
            from used in UsedFolders(file.Text)
            where used != file.Folder && !Allowed[file.Folder].Contains(used)
            select $"{file.Folder}/{file.Name} uses {used}";

        Assert.Empty(violations);
    }

    [Fact]
    public void Only_the_Modbus_adapter_knows_the_Modbus_library()
    {
        var violations = SourceFiles()
            .Where(f => f.Text.Contains("using FluentModbus", StringComparison.Ordinal))
            .Select(f => $"{f.Folder}/{f.Name}")
            .Where(path => !path.StartsWith("Modbus/", StringComparison.Ordinal));

        Assert.Empty(violations);
    }

    [Fact]
    public void Only_the_OPC_UA_adapter_knows_the_OPC_UA_library()
    {
        var violations = SourceFiles()
            .Where(f => f.Text.Contains("using Opc.Ua", StringComparison.Ordinal))
            .Select(f => $"{f.Folder}/{f.Name}")
            .Where(path => !path.StartsWith("OpcUa/", StringComparison.Ordinal));

        Assert.Empty(violations);
    }

    private sealed record SourceFile(string Folder, string Name, string Text);

    private static IEnumerable<string> UsedFolders(string text) =>
        DependencyPattern().Matches(text).Select(m => m.Groups[1].Value).Distinct();

    [GeneratedRegex(@"\bScadaLab\.Acquisition\.([A-Z][A-Za-z0-9]*)\b")]
    private static partial Regex DependencyPattern();

    private static IEnumerable<SourceFile> SourceFiles()
    {
        var module = Path.Combine(RepositoryRoot(), "scada", "ScadaLab.Acquisition");
        return Directory.EnumerateFiles(module, "*.cs", SearchOption.AllDirectories)
            .Select(path => Path.GetRelativePath(module, path).Split(Path.DirectorySeparatorChar))
            .Where(parts => parts[0] is not ("bin" or "obj"))
            .Select(parts => new SourceFile(
                Folder: parts.Length == 1 ? Root : parts[0],
                Name: parts[^1],
                Text: File.ReadAllText(Path.Combine([module, .. parts]))));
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
