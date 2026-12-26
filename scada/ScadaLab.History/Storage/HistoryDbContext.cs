using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ScadaLab.History.Storage;

/// <summary>The history database: a SQLite file (ADR-0009, ADR-0042).</summary>
internal sealed class HistoryDbContext(DbContextOptions<HistoryDbContext> options) : DbContext(options)
{
    public DbSet<StoredChange> Changes => Set<StoredChange>();

    public DbSet<CollectionPeriod> Periods => Set<CollectionPeriod>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder) =>
        configurationBuilder.Properties<DateTimeOffset>().HaveConversion<UtcMilliseconds>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StoredChange>(change =>
        {
            // By name, as in the API (ADR-0015): readable in the file, and reordering an enum changes nothing.
            change.Property(c => c.Quality).HasConversion<string>();
            change.Property(c => c.Reason).HasConversion<string>();

            // The question of every chart: one tag, a range of time.
            change.HasIndex(c => new { c.Tag, c.ChangedAt });
            change.HasOne<CollectionPeriod>().WithMany().HasForeignKey(c => c.PeriodId);
        });
    }

    /// <summary>
    /// UTC milliseconds in an integer: the SQLite provider does not compare or sort <see cref="DateTimeOffset"/> in SQL
    /// (EF Core documentation, "SQLite EF Core Database Provider Limitations").
    /// </summary>
    private sealed class UtcMilliseconds() : ValueConverter<DateTimeOffset, long>(
        time => time.ToUnixTimeMilliseconds(), milliseconds => DateTimeOffset.FromUnixTimeMilliseconds(milliseconds));

    /// <summary>For <c>dotnet ef</c> only: it needs the model, not the server or a real file.</summary>
    private sealed class DesignTimeFactory : IDesignTimeDbContextFactory<HistoryDbContext>
    {
        public HistoryDbContext CreateDbContext(string[] args) =>
            new(new DbContextOptionsBuilder<HistoryDbContext>().UseSqlite("Data Source=design-time.db").Options);
    }
}
