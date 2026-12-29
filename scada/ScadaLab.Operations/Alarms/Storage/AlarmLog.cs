using System.Collections.Concurrent;
using System.Threading.Channels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace ScadaLab.Operations.Alarms.Storage;

/// <summary>
/// The file with every transition. Lines are added from any thread and written by one. A disk that fails is logged, never
/// thrown: alarms work without their log.
/// </summary>
internal sealed class AlarmLog(
    IDbContextFactory<AlarmDbContext> database, TimeProvider time, IOptions<AlarmOptions> options, ILogger<AlarmLog> logger)
{
    /// <summary>How many lines wait for a disk that refuses them; then the oldest are dropped. Our choice.</summary>
    internal const int MaxWaiting = 10_000;

    private static readonly TimeSpan CleanEvery = TimeSpan.FromHours(1);

    private readonly ConcurrentQueue<StoredTransition> _waiting = new();
    // One place is enough: "there are new lines" said twice is still once.
    private readonly Channel<bool> _written = Channel.CreateBounded<bool>(new BoundedChannelOptions(1) { FullMode = BoundedChannelFullMode.DropWrite });
    private bool _isFailing;
    private bool _isClosed;
    private DateTimeOffset _nextClean = DateTimeOffset.MinValue;

    /// <summary>An item after new lines are in the file, so whoever reads the file then finds them. For one reader.</summary>
    public ChannelReader<bool> Written => _written.Reader;

    /// <summary>
    /// Creates or updates the file and reads the last line of every alarm. When that fails there is no log until the next
    /// start: new lines would repeat the numbers of old ones.
    /// </summary>
    public IReadOnlyList<StoredTransition> Open()
    {
        try
        {
            using var db = database.CreateDbContext();
            if (Path.GetDirectoryName(db.Database.GetDbConnection().DataSource) is { Length: > 0 } folder)
            {
                Directory.CreateDirectory(folder);
            }

            db.Database.Migrate();
            return db.Transitions.AsNoTracking()
                .Where(t => !db.Transitions.Any(newer => newer.Alarm == t.Alarm && newer.Id > t.Id))
                .ToArray();
        }
        catch (Exception exception) // The recovery point: an alarm is worth more than its log.
        {
            _isClosed = true;
            logger.LogError(exception, "Alarms: cannot open the log; nothing is logged or remembered until the next start");
            return [];
        }
    }

    /// <summary>The newest lines first. A file that cannot be read throws: the reader has to know.</summary>
    /// <param name="before">Only lines older than the one with this id; <c>null</c> for the newest.</param>
    /// <param name="limit">How many at most.</param>
    /// <exception cref="System.Data.Common.DbException">The file cannot be read.</exception>
    public IReadOnlyList<StoredTransition> Read(long? before, int limit)
    {
        using var db = database.CreateDbContext();
        return db.Transitions.AsNoTracking()
            .Where(t => before == null || t.Id < before)
            .OrderByDescending(t => t.Id).Take(limit).ToArray();
    }

    public void Add(StoredTransition transition)
    {
        ArgumentNullException.ThrowIfNull(transition);

        if (!_isClosed) _waiting.Enqueue(transition);
    }

    /// <summary>Writes what is waiting, in one transaction, and deletes old lines when it is time. One caller at a time.</summary>
    public void Write()
    {
        if (_isClosed) return;

        try
        {
            var lines = _waiting.ToArray();
            if (lines.Length > 0)
            {
                using var db = database.CreateDbContext();
                db.Transitions.AddRange(lines.Select(Copy));
                db.SaveChanges();
                for (var written = 0; written < lines.Length; written++) _waiting.TryDequeue(out _);
                _written.Writer.TryWrite(true);
            }

            if (_isFailing) logger.LogInformation("Alarms: writing the log again");
            _isFailing = false;
            CleanIfDue();
        }
        catch (Exception exception) // As above; the lines are still waiting.
        {
            if (!_isFailing) logger.LogWarning(exception, "Alarms: cannot write the log, trying again every second");
            _isFailing = true;
            DropOldest();
        }
    }

    // EF Core writes the id into the object it stores. After a failed attempt the object must be new again.
    private static StoredTransition Copy(StoredTransition line) => new()
    {
        Alarm = line.Alarm,
        Subject = line.Subject,
        Condition = line.Condition,
        At = line.At,
        Transition = line.Transition,
        State = line.State,
        Level = line.Level,
        Priority = line.Priority,
        Number = line.Number,
        RaisedAt = line.RaisedAt,
        EndedAt = line.EndedAt,
        UserId = line.UserId,
        UserName = line.UserName,
    };

    private void DropOldest()
    {
        var dropped = 0;
        while (_waiting.Count > MaxWaiting && _waiting.TryDequeue(out _)) dropped++;
        if (dropped > 0) logger.LogError("Alarms: {Lines} lines of the log are lost", dropped);
    }

    private void CleanIfDue()
    {
        var now = time.GetUtcNow();
        if (now < _nextClean) return;

        _nextClean = now + CleanEvery;
        var limit = now - options.Value.Retention;
        using var db = database.CreateDbContext();
        // The last line of an alarm stays however old it is: it is the present state.
        db.Transitions
            .Where(t => t.At < limit && db.Transitions.Any(newer => newer.Alarm == t.Alarm && newer.Id > t.Id))
            .ExecuteDelete();
    }
}
