using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace ScadaLab.Access.Storage;

/// <summary>
/// The users in the file. Unlike the log of alarms, a file that fails throws here: without it nobody can be let in.
/// </summary>
internal sealed partial class UserDirectory(IDbContextFactory<AccessDbContext> database, TimeProvider time)
{
    /// <summary>Our choice.</summary>
    internal const int MinPasswordLength = 12;

    /// <summary>Our choice: long enough for any phrase, and nobody makes the server hash megabytes.</summary>
    internal const int MaxPasswordLength = 256;

    private static readonly PasswordHasher<StoredUser> Hasher = new();

    // For an unknown login: checking it must take as long as a wrong password, or the time tells which logins exist.
    private static readonly StoredUser Nobody = new()
    {
        Login = "", Name = "", PasswordHash = Hasher.HashPassword(null!, Guid.NewGuid().ToString()),
    };

    /// <summary>Creates or updates the file. Call it once, before anything else.</summary>
    public void Open()
    {
        using var db = database.CreateDbContext();
        var file = Path.GetFullPath(db.Database.GetDbConnection().DataSource);
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);

        // Before SQLite does it: SQLite would let others read the hashes, depending on the umask.
        var options = new FileStreamOptions { Mode = FileMode.OpenOrCreate, Access = FileAccess.Write, Share = FileShare.ReadWrite };
        if (!OperatingSystem.IsWindows()) options.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        using (new FileStream(file, options)) { }

        db.Database.Migrate();
    }

    /// <summary>Adds a user.</summary>
    /// <param name="login">Letters a–z, digits, dot, dash or underscore; capitals make no difference.</param>
    /// <param name="name">What people read; not blank.</param>
    /// <param name="password">From <see cref="MinPasswordLength"/> to <see cref="MaxPasswordLength"/> characters.</param>
    /// <param name="roles">May be empty: the user can log in and do nothing.</param>
    /// <exception cref="ArgumentException">A value breaks its rule.</exception>
    /// <exception cref="InvalidOperationException">The login is taken, perhaps by a disabled user.</exception>
    public User Add(string login, string name, string password, IEnumerable<Role> roles)
    {
        ArgumentNullException.ThrowIfNull(login);
        ArgumentException.ThrowIfNullOrWhiteSpace(name);
        ArgumentNullException.ThrowIfNull(password);
        ArgumentNullException.ThrowIfNull(roles);
        login = Normalize(login);
        if (!LoginRule().IsMatch(login)) throw new ArgumentException("Only letters a–z, digits, dot, dash and underscore.", nameof(login));
        if (password.Length is < MinPasswordLength or > MaxPasswordLength)
        {
            throw new ArgumentException($"From {MinPasswordLength} to {MaxPasswordLength} characters.", nameof(password));
        }

        using var db = database.CreateDbContext();
        // Two at the same moment: the unique index refuses the second.
        if (db.Users.Any(u => u.Login == login)) throw new InvalidOperationException($"The login '{login}' is taken.");

        var user = new StoredUser
        {
            Login = login,
            Name = name.Trim(),
            PasswordHash = Hasher.HashPassword(null!, password),
            Roles = [.. roles.Distinct().Select(role => new StoredUserRole { Role = role })],
        };
        // Two saves, for the id in the audit line, in one transaction.
        using var transaction = db.Database.BeginTransaction();
        db.Users.Add(user);
        db.SaveChanges();
        db.Audit.Add(Line(AuditEvent.UserAdded, user));
        db.SaveChanges();
        transaction.Commit();
        return ToUser(user);
    }

    /// <summary>
    /// The user, or <c>null</c> when the login is unknown, the password wrong or the user disabled. The caller cannot tell
    /// which, so it cannot tell the browser either.
    /// </summary>
    public User? Verify(string login, string password)
    {
        ArgumentNullException.ThrowIfNull(login);
        ArgumentNullException.ThrowIfNull(password);

        if (password.Length > MaxPasswordLength) return null;

        login = Normalize(login);
        using var db = database.CreateDbContext();
        var user = db.Users.AsNoTracking().Include(u => u.Roles).SingleOrDefault(u => u.Login == login);
        var isRight = Hasher.VerifyHashedPassword(null!, (user ?? Nobody).PasswordHash, password) != PasswordVerificationResult.Failed;
        return user is { IsDisabled: false } && isRight ? ToUser(user) : null;
    }

    /// <summary>Lets the user in no more. <c>false</c> when there is no such login.</summary>
    public bool Disable(string login)
    {
        ArgumentNullException.ThrowIfNull(login);

        login = Normalize(login);
        using var db = database.CreateDbContext();
        if (db.Users.SingleOrDefault(u => u.Login == login) is not { } user) return false;

        if (!user.IsDisabled) db.Audit.Add(Line(AuditEvent.UserDisabled, user));
        user.IsDisabled = true;
        db.SaveChanges();
        return true;
    }

    /// <summary>Whether anybody could log in at all.</summary>
    public bool HasUsers()
    {
        using var db = database.CreateDbContext();
        return db.Users.Any(u => !u.IsDisabled);
    }

    /// <summary>All users, also the disabled ones, in the order they were added.</summary>
    public IReadOnlyList<(User User, bool IsDisabled)> List()
    {
        using var db = database.CreateDbContext();
        return [.. db.Users.AsNoTracking().Include(u => u.Roles).OrderBy(u => u.Id).AsEnumerable().Select(u => (ToUser(u), u.IsDisabled))];
    }

    /// <summary>The newest lines of the audit log, the oldest of them first.</summary>
    public IReadOnlyList<StoredAuditLine> LastAuditLines(int limit)
    {
        using var db = database.CreateDbContext();
        return [.. db.Audit.AsNoTracking().OrderByDescending(l => l.Id).Take(limit).AsEnumerable().Reverse()];
    }

    internal static string Normalize(string login) => login.Trim().ToLowerInvariant();

    internal static User ToUser(StoredUser user) => new(user.Id, user.Login, user.Name, [.. user.Roles.Select(r => r.Role).Order()]);

    private StoredAuditLine Line(AuditEvent what, StoredUser user) =>
        new() { At = time.GetUtcNow(), Event = what, UserId = user.Id, UserName = user.Name };

    [GeneratedRegex(@"\A[a-z0-9._-]{1,64}\z")]
    private static partial Regex LoginRule();
}
