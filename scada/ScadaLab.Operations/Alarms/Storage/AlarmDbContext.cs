using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ScadaLab.Operations.Alarms.Storage;

/// <summary>The log of alarms: a SQLite file of this module, apart from the history (ADR-0043).</summary>
internal sealed class AlarmDbContext(DbContextOptions<AlarmDbContext> options) : DbContext(options)
{
    public DbSet<StoredTransition> Transitions => Set<StoredTransition>();

    // As in the history (ADR-0042): the SQLite provider does not compare DateTimeOffset in SQL.
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder) =>
        configurationBuilder.Properties<DateTimeOffset>().HaveConversion<UtcMilliseconds>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StoredTransition>(transition =>
        {
            // By name: readable in the file, and reordering an enum changes nothing.
            transition.Property(t => t.Transition).HasConversion<string>();
            transition.Property(t => t.State).HasConversion<string>();
            transition.Property(t => t.Condition).HasConversion<string>();
            transition.Property(t => t.Priority).HasConversion<string>();

            transition.HasIndex(t => new { t.Alarm, t.Id }); // the last line of an alarm
            transition.HasIndex(t => t.At);
        });
    }

    private sealed class UtcMilliseconds() : ValueConverter<DateTimeOffset, long>(
        time => time.ToUnixTimeMilliseconds(), milliseconds => DateTimeOffset.FromUnixTimeMilliseconds(milliseconds));

    /// <summary>For <c>dotnet ef</c> only: it needs the model, not the server or a real file.</summary>
    private sealed class DesignTimeFactory : IDesignTimeDbContextFactory<AlarmDbContext>
    {
        public AlarmDbContext CreateDbContext(string[] args) =>
            new(new DbContextOptionsBuilder<AlarmDbContext>().UseSqlite("Data Source=design-time.db").Options);
    }
}
