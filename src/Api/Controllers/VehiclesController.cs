using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Api.Data;
using Api.Vehicles;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Controllers;

public record NewVehicle(
    [Required, StringLength(60)] string Name,
    [Required] VehicleType? Type,
    [Required] FuelType? Fuel,
    [StringLength(20)] string? Registration,
    [StringLength(500)] string? Notes,
    [Required, Range(0, 2_000_000)] int? OdometerKm);

public record VehicleSummary(
    int Id, string Name, VehicleType Type, FuelType Fuel, string? Registration,
    int? OdometerKm, DateTimeOffset? OdometerAt);

[ApiController]
[Route("api/vehicles")]
public class VehiclesController(AppDbContext db, TimeProvider clock) : ControllerBase
{
    private string OwnerId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    [HttpGet]
    public async Task<IReadOnlyList<VehicleSummary>> List(CancellationToken ct)
    {
        var rows = await db.Vehicles
            .Where(v => v.OwnerId == OwnerId)
            .OrderBy(v => v.Id)
            .Select(v => new
            {
                Vehicle = v,
                Latest = v.OdometerReadings
                    .OrderByDescending(r => r.Km).ThenByDescending(r => r.ReadAt)
                    .FirstOrDefault(),
            })
            .AsNoTracking()
            .ToListAsync(ct);

        return [.. rows.Select(x => Summary(x.Vehicle, x.Latest))];
    }

    [HttpPost]
    public async Task<ActionResult<VehicleSummary>> Create(NewVehicle input, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var vehicle = new Vehicle
        {
            OwnerId = OwnerId,
            Name = input.Name.Trim(),
            Type = input.Type!.Value,
            Fuel = input.Fuel!.Value,
            Registration = Clean(input.Registration),
            Notes = Clean(input.Notes),
            CreatedAt = now,
        };
        vehicle.Parts.AddRange(DefaultParts.For(vehicle.Type)
            .Select((name, i) => new Part { Name = name, SortOrder = i }));
        var reading = new OdometerReading
        {
            Km = input.OdometerKm!.Value,
            ReadAt = now,
            Source = OdometerSource.Manual,
        };
        vehicle.OdometerReadings.Add(reading);

        db.Vehicles.Add(vehicle);
        await db.SaveChangesAsync(ct);

        return Created($"/api/vehicles/{vehicle.Id}", Summary(vehicle, reading));
    }

    private static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();

    private static VehicleSummary Summary(Vehicle v, OdometerReading? latest) =>
        new(v.Id, v.Name, v.Type, v.Fuel, v.Registration, latest?.Km, latest?.ReadAt);
}
