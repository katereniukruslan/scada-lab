using Microsoft.EntityFrameworkCore;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access.Tests;

/// <summary>The commands of the terminal, against a real file.</summary>
public sealed class AccessTerminalTests : IDisposable
{
    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-terminal-");
    private readonly UserDirectory _users;

    public AccessTerminalTests() => _users = new(new Factory(Path.Combine(_folder.FullName, "access.db")), TimeProvider.System);

    public void Dispose() => _folder.Delete(recursive: true);

    [Fact]
    public void A_user_is_added_listed_and_disabled_with_a_trace()
    {
        Assert.Equal((0, "Added 1  anna  Anna Nowak  Viewer, Operator"), Run("users", "add", "Anna", "--name", "Anna Nowak", "--role", "operator", "--role", "Viewer"));
        Assert.Equal((0, "1  anna  Anna Nowak  Viewer, Operator"), Run("users", "list"));
        Assert.Equal(0, Run("users", "disable", "anna").Code);
        Assert.EndsWith("disabled", Run("users", "list").Output, StringComparison.Ordinal);

        var audit = Run("audit").Output;
        Assert.Matches(@"UserAdded +1 Anna Nowak\s+.*UserDisabled +1 Anna Nowak", audit);
    }

    [Fact]
    public void What_breaks_a_rule_is_refused()
    {
        Assert.Equal(1, Run("users", "disable", "nobody").Code);
        Assert.Equal(1, Run("users", "add", "anna nowak", "--name", "Anna").Code);
        var typed = new Queue<string>(["correct horse battery", "correct horse batterz"]);
        Assert.Equal(1, AccessTerminal.Run(["users", "add", "anna", "--name", "Anna"], _users, TextWriter.Null, _ => typed.Dequeue()));
        Assert.Equal("", Run("users", "list").Output);
    }

    [Theory]
    [InlineData("Unknown argument \"Lis\"", "--name", "Piotr", "Lis", "--", "role", "Engineer")] // No quotes around the name.
    [InlineData("space after \"--\"", "--name", "Piotr Lis", "--", "role", "Engineer")]
    [InlineData("--name is missing")]
    [InlineData("--name needs a value", "--name", "--role", "Viewer")]
    [InlineData("--role needs a value", "--name", "Piotr", "--role")]
    [InlineData("no role \"Admin\"", "--name", "Piotr", "--role", "Admin")]
    [InlineData("no role \"1\"", "--name", "Piotr", "--role", "1")] // Not a number of the enum.
    public void A_mistake_is_named_before_the_password_is_asked(string expected, params string[] options)
    {
        using var output = new StringWriter();

        var code = AccessTerminal.Run(["users", "add", "piotr", .. options], _users, output, _ => throw new InvalidOperationException("Asked."));

        Assert.Equal(2, code);
        Assert.Contains(expected, output.ToString(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("users")]
    [InlineData("users", "add")]
    [InlineData("users", "remove", "anna")]
    public void An_unknown_command_shows_the_usage(params string[] args)
    {
        var (code, output) = Run(args);

        Assert.Equal(2, code);
        Assert.StartsWith("users add <login>", output, StringComparison.Ordinal);
    }

    private (int Code, string Output) Run(params string[] args)
    {
        using var output = new StringWriter();
        var code = AccessTerminal.Run(args, _users, output, _ => "correct horse battery");
        return (code, output.ToString().Trim());
    }

    private sealed class Factory(string file) : IDbContextFactory<AccessDbContext>
    {
        public AccessDbContext CreateDbContext() =>
            new(new DbContextOptionsBuilder<AccessDbContext>().UseSqlite($"Data Source={file};Pooling=False").Options);
    }
}
