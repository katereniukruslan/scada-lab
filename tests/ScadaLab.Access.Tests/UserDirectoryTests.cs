using System.Text;
using Microsoft.EntityFrameworkCore;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access.Tests;

/// <summary>Against a real SQLite file; examples R4–R10 of docs/plan/stage-1.md.</summary>
public sealed class UserDirectoryTests : IDisposable
{
    private const string Password = "correct horse battery";

    private readonly DirectoryInfo _folder = Directory.CreateTempSubdirectory("scada-lab-access-");
    private readonly UserDirectory _users;

    public UserDirectoryTests() => _users = OpenDirectory();

    private string DatabaseFile => Path.Combine(_folder.FullName, "data", "access.db");

    public void Dispose() => _folder.Delete(recursive: true);

    [Fact]
    public void R4_the_right_password_gives_the_user_with_the_roles()
    {
        var added = _users.Add("anna", "Anna Nowak", Password, [Role.Engineer, Role.Operator, Role.Operator]);

        var user = _users.Verify("anna", Password);

        Assert.NotNull(user);
        Assert.Equal((added.Id, "anna", "Anna Nowak"), (user.Id, user.Login, user.Name));
        Assert.Equal([Role.Operator, Role.Engineer], user.Roles);
    }

    [Fact]
    public void R5_a_wrong_password_an_unknown_login_and_a_disabled_user_are_all_nobody()
    {
        _users.Add("anna", "Anna Nowak", Password, [Role.Operator]);
        _users.Add("piotr", "Piotr Lis", Password, [Role.Operator]);
        Assert.True(_users.Disable("Piotr"));

        Assert.Null(_users.Verify("anna", Password + "!"));
        Assert.Null(_users.Verify("anna", ""));
        Assert.Null(_users.Verify("nobody", Password));
        Assert.Null(_users.Verify("piotr", Password));
        Assert.False(_users.Disable("nobody"));
    }

    [Fact]
    public void R6_capitals_in_a_login_make_no_difference()
    {
        _users.Add("Anna", "Anna Nowak", Password, []);

        Assert.Equal("anna", _users.Verify("ANNA", Password)?.Login);
        Assert.Throws<InvalidOperationException>(() => _users.Add("anna", "Another Anna", Password, []));
    }

    [Fact]
    public void R7_the_login_of_a_disabled_user_stays_taken()
    {
        _users.Add("anna", "Anna Nowak", Password, []);
        _users.Disable("anna");

        Assert.Throws<InvalidOperationException>(() => _users.Add("anna", "Another Anna", Password, []));
    }

    [Fact]
    public void R8_a_password_has_at_least_12_characters()
    {
        Assert.Throws<ArgumentException>(() => _users.Add("anna", "Anna Nowak", new string('x', 11), []));
        _users.Add("anna", "Anna Nowak", new string('x', 12), []);
    }

    [Theory]
    [InlineData("")]
    [InlineData("anna nowak")]
    [InlineData("anna\n")]
    [InlineData("аnna")] // The first letter is Cyrillic: it looks the same in a log.
    public void A_login_that_could_mislead_is_refused_or_cleaned(string login)
    {
        if (login.Trim() == "anna") Assert.Equal("anna", _users.Add(login, "Anna", Password, []).Login);
        else Assert.Throws<ArgumentException>(() => _users.Add(login, "Anna", Password, []));
    }

    [Fact]
    public void R9_users_survive_a_restart()
    {
        _users.Add("anna", "Anna Nowak", Password, [Role.Viewer]);

        Assert.Equal([Role.Viewer], OpenDirectory().Verify("anna", Password)?.Roles);
    }

    [Fact]
    public void R10_the_file_has_no_password_and_only_its_owner_reads_it()
    {
        _users.Add("anna", "Anna Nowak", Password, []);

        Assert.DoesNotContain(Password, Encoding.UTF8.GetString(File.ReadAllBytes(DatabaseFile)), StringComparison.Ordinal);
        if (!OperatingSystem.IsWindows())
        {
            Assert.Equal(UnixFileMode.UserRead | UnixFileMode.UserWrite, File.GetUnixFileMode(DatabaseFile));
        }
    }

    [Fact]
    public void The_migrations_match_the_classes()
    {
        using var db = new Factory(DatabaseFile).CreateDbContext();
        Assert.False(db.Database.HasPendingModelChanges());
    }

    private UserDirectory OpenDirectory()
    {
        var users = new UserDirectory(new Factory(DatabaseFile), TimeProvider.System);
        users.Open();
        return users;
    }

    private sealed class Factory(string file) : IDbContextFactory<AccessDbContext>
    {
        public AccessDbContext CreateDbContext() =>
            new(new DbContextOptionsBuilder<AccessDbContext>().UseSqlite($"Data Source={file};Pooling=False").Options);
    }
}
