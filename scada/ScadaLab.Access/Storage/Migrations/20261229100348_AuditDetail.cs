using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScadaLab.Access.Storage.Migrations;

/// <inheritdoc />
public partial class _20261229100348_AuditDetail : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "Detail",
            table: "Audit",
            type: "TEXT",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "Detail",
            table: "Audit");
    }
}
