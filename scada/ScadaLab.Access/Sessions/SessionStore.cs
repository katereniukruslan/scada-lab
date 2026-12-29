using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using ScadaLab.Access.Storage;

namespace ScadaLab.Access.Sessions;

/// <summary>Who is logged in, in the file: a restart of the SCADA throws nobody out (ADR-0044).</summary>
/// <remarks>
/// Every change is written in one transaction with its audit line: nobody is logged in without a trace.
/// A file that fails throws <see cref="System.Data.Common.DbException"/> or <see cref="DbUpdateException"/>.
/// </remarks>
internal sealed class SessionStore(IDbContextFactory<AccessDbContext> database, TimeProvider time)
{
    /// <summary>An address can be thousands of characters long. Our choice.</summary>
    private const int MaxDetail = 200;

    /// <summary>Starts a session and returns its key, for the cookie only.</summary>
    /// <param name="user">Somebody whose password was right.</param>
    /// <param name="previousKey">The session of the same browser that this one replaces, if any: a login over a login.</param>
    public string Start(User user, string? previousKey)
    {
        ArgumentNullException.ThrowIfNull(user);

        // Always a new key: one planted in the browser before the login is worth nothing (session fixation).
        var key = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        using var db = database.CreateDbContext();
        if (previousKey is not null) Remove(db, previousKey);
        db.Sessions.Add(new() { KeyHash = Hash(key), UserId = user.Id, StartedAt = time.GetUtcNow() });
        db.Audit.Add(Line(AuditEvent.LoggedIn, user.Id, user.Name));
        db.SaveChanges();
        return key;
    }

    /// <summary>
    /// The user of the session with the roles of this moment, or <c>null</c>. Read every time, so a disabled user is out
    /// with the next request.
    /// </summary>
    public User? Find(string key)
    {
        ArgumentNullException.ThrowIfNull(key);

        var hash = Hash(key);
        using var db = database.CreateDbContext();
        var user = db.Users.AsNoTracking().Include(u => u.Roles)
            .SingleOrDefault(u => !u.IsDisabled && db.Sessions.Any(s => s.KeyHash == hash && s.UserId == u.Id));
        return user is null ? null : UserDirectory.ToUser(user);
    }

    /// <summary>Ends the session. An unknown key is no error: the browser is logged out either way.</summary>
    public void End(string key)
    {
        ArgumentNullException.ThrowIfNull(key);

        using var db = database.CreateDbContext();
        Remove(db, key);
        db.SaveChanges();
    }

    /// <summary>Writes down a login that failed.</summary>
    public void RecordFailure(string login)
    {
        ArgumentNullException.ThrowIfNull(login);

        login = UserDirectory.Normalize(login);
        using var db = database.CreateDbContext();
        var user = db.Users.AsNoTracking().SingleOrDefault(u => u.Login == login);
        db.Audit.Add(Line(AuditEvent.LoginFailed, user?.Id, user?.Name));
        db.SaveChanges();
    }

    /// <summary>Writes down a request the user may not make.</summary>
    public void RecordRefusal(long userId, string? userName, string request)
    {
        ArgumentNullException.ThrowIfNull(request);

        using var db = database.CreateDbContext();
        db.Audit.Add(Line(AuditEvent.Refused, userId, userName, request.Length > MaxDetail ? request[..MaxDetail] : request));
        db.SaveChanges();
    }

    private void Remove(AccessDbContext db, string key)
    {
        var hash = Hash(key);
        if (db.Sessions.SingleOrDefault(s => s.KeyHash == hash) is not { } session) return;

        var user = db.Users.AsNoTracking().Single(u => u.Id == session.UserId);
        db.Sessions.Remove(session);
        db.Audit.Add(Line(AuditEvent.LoggedOut, user.Id, user.Name));
    }

    private StoredAuditLine Line(AuditEvent what, long? userId, string? userName, string? detail = null) =>
        new() { At = time.GetUtcNow(), Event = what, UserId = userId, UserName = userName, Detail = detail };

    // No salt and no slow hash: the key is 256 random bits, there is nothing to guess.
    private static string Hash(string key) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key)));
}
