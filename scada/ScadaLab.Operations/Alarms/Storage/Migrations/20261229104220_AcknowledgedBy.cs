using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScadaLab.Operations.Alarms.Storage.Migrations;

/// <inheritdoc />
public partial class _20261229104220_AcknowledgedBy : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<long>(
            name: "UserId",
            table: "Transitions",
            type: "INTEGER",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "UserName",
            table: "Transitions",
            type: "TEXT",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "UserId",
            table: "Transitions");

        migrationBuilder.DropColumn(
            name: "UserName",
            table: "Transitions");
    }
}
