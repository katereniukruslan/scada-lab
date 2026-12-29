using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace ScadaLab.Access.Storage;

/// <summary>The file of this module, with no link to the files of the others (ADR-0044).</summary>
internal sealed class AccessDbContext(DbContextOptions<AccessDbContext> options) : DbContext(options)
{
    public DbSet<StoredUser> Users => Set<StoredUser>();

    public DbSet<StoredSession> Sessions => Set<StoredSession>();

    public DbSet<StoredAuditLine> Audit => Set<StoredAuditLine>();

    // As in the history (ADR-0042): the SQLite provider does not compare DateTimeOffset in SQL.
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder) =>
        configurationBuilder.Properties<DateTimeOffset>().HaveConversion<UtcMilliseconds>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<StoredUser>(user =>
        {
            user.HasIndex(u => u.Login).IsUnique();
            user.HasMany(u => u.Roles).WithOne().HasForeignKey(r => r.UserId);
        });
        modelBuilder.Entity<StoredUserRole>(role =>
        {
            role.HasKey(r => new { r.UserId, r.Role });
            role.Property(r => r.Role).HasConversion<string>(); // By name: reordering the enum gives nobody another role.
        });
        modelBuilder.Entity<StoredSession>(session =>
        {
            session.HasKey(s => s.KeyHash);
            session.HasOne<StoredUser>().WithMany().HasForeignKey(s => s.UserId);
        });
        modelBuilder.Entity<StoredAuditLine>().Property(l => l.Event).HasConversion<string>();
    }

    private sealed class UtcMilliseconds() : ValueConverter<DateTimeOffset, long>(
        time => time.ToUnixTimeMilliseconds(), milliseconds => DateTimeOffset.FromUnixTimeMilliseconds(milliseconds));

    /// <summary>For <c>dotnet ef</c> only: it needs the model, not the server or a real file.</summary>
    private sealed class DesignTimeFactory : IDesignTimeDbContextFactory<AccessDbContext>
    {
        public AccessDbContext CreateDbContext(string[] args) =>
            new(new DbContextOptionsBuilder<AccessDbContext>().UseSqlite("Data Source=design-time.db").Options);
    }
}
