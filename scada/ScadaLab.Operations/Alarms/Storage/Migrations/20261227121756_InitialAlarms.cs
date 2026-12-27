using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScadaLab.Operations.Alarms.Storage.Migrations;

/// <inheritdoc />
public partial class _20261227121756_InitialAlarms : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Transitions",
            columns: table => new
            {
                Id = table.Column<long>(type: "INTEGER", nullable: false)
                    .Annotation("Sqlite:Autoincrement", true),
                Alarm = table.Column<string>(type: "TEXT", nullable: false),
                Subject = table.Column<string>(type: "TEXT", nullable: false),
                At = table.Column<long>(type: "INTEGER", nullable: false),
                Transition = table.Column<string>(type: "TEXT", nullable: false),
                State = table.Column<string>(type: "TEXT", nullable: false),
                Level = table.Column<int>(type: "INTEGER", nullable: false),
                Condition = table.Column<string>(type: "TEXT", nullable: false),
                Priority = table.Column<string>(type: "TEXT", nullable: false),
                Number = table.Column<long>(type: "INTEGER", nullable: false),
                RaisedAt = table.Column<long>(type: "INTEGER", nullable: true),
                EndedAt = table.Column<long>(type: "INTEGER", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Transitions", x => x.Id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Transitions_Alarm_Id",
            table: "Transitions",
            columns: new[] { "Alarm", "Id" });

        migrationBuilder.CreateIndex(
            name: "IX_Transitions_At",
            table: "Transitions",
            column: "At");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Transitions");
    }
}
