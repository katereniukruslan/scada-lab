using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScadaLab.History.Storage.Migrations;

/// <inheritdoc />
public partial class _20261226215043_InitialHistory : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Periods",
            columns: table => new
            {
                Id = table.Column<long>(type: "INTEGER", nullable: false)
                    .Annotation("Sqlite:Autoincrement", true),
                StartedAt = table.Column<long>(type: "INTEGER", nullable: false),
                LastSeenAt = table.Column<long>(type: "INTEGER", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Periods", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Changes",
            columns: table => new
            {
                Id = table.Column<long>(type: "INTEGER", nullable: false)
                    .Annotation("Sqlite:Autoincrement", true),
                PeriodId = table.Column<long>(type: "INTEGER", nullable: false),
                Tag = table.Column<string>(type: "TEXT", nullable: false),
                ChangedAt = table.Column<long>(type: "INTEGER", nullable: false),
                Value = table.Column<double>(type: "REAL", nullable: true),
                Quality = table.Column<string>(type: "TEXT", nullable: false),
                Reason = table.Column<string>(type: "TEXT", nullable: false),
                SourceTimestamp = table.Column<long>(type: "INTEGER", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Changes", x => x.Id);
                table.ForeignKey(
                    name: "FK_Changes_Periods_PeriodId",
                    column: x => x.PeriodId,
                    principalTable: "Periods",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Changes_PeriodId",
            table: "Changes",
            column: "PeriodId");

        migrationBuilder.CreateIndex(
            name: "IX_Changes_Tag_ChangedAt",
            table: "Changes",
            columns: new[] { "Tag", "ChangedAt" });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Changes");

        migrationBuilder.DropTable(
            name: "Periods");
    }
}
