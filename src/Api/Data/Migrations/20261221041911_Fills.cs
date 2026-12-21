using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261221041911_Fills : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "SourceId",
            table: "OdometerReadings");

        migrationBuilder.CreateTable(
            name: "Fills",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                VehicleId = table.Column<int>(type: "int", nullable: false),
                FilledAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                OdometerReadingId = table.Column<int>(type: "int", nullable: false),
                Litres = table.Column<decimal>(type: "decimal(8,3)", precision: 8, scale: 3, nullable: false),
                RatePerLitre = table.Column<decimal>(type: "decimal(8,2)", precision: 8, scale: 2, nullable: false),
                Amount = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false),
                IsFullTank = table.Column<bool>(type: "bit", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Fills", x => x.Id);
                table.ForeignKey(
                    name: "FK_Fills_OdometerReadings_OdometerReadingId",
                    column: x => x.OdometerReadingId,
                    principalTable: "OdometerReadings",
                    principalColumn: "Id");
                table.ForeignKey(
                    name: "FK_Fills_Vehicles_VehicleId",
                    column: x => x.VehicleId,
                    principalTable: "Vehicles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Fills_OdometerReadingId",
            table: "Fills",
            column: "OdometerReadingId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Fills_VehicleId",
            table: "Fills",
            column: "VehicleId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "Fills");

        migrationBuilder.AddColumn<int>(
            name: "SourceId",
            table: "OdometerReadings",
            type: "int",
            nullable: true);
    }
}
