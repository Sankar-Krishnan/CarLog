using System.ComponentModel.DataAnnotations;
using Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Controllers;

public record FillInput(
    [Required] DateTimeOffset? FilledAt,
    [Required, Range(0, 2_000_000)] int? OdometerKm,
    [Required, Range(0.001, 500)] decimal? Litres,
    [Required, Range(0.01, 1000)] decimal? RatePerLitre,
    [Required, Range(0.01, 100_000)] decimal? Amount,
    [Required] bool? IsFullTank);

public record FillView(
    int Id, DateTimeOffset FilledAt, int OdometerKm,
    decimal Litres, decimal RatePerLitre, decimal Amount, bool IsFullTank);

[Route("api/vehicles/{vehicleId:int}/fills")]
public class FillsController(AppDbContext db, TimeProvider clock) : VehicleControllerBase(db)
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<FillView>>> List(int vehicleId, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is null) return NotFound();

        return await Db.Fills
            .Where(f => f.VehicleId == vehicleId)
            .OrderByDescending(f => f.FilledAt).ThenByDescending(f => f.Id)
            .Select(f => new FillView(
                f.Id, f.FilledAt, f.OdometerReading.Km,
                f.Litres, f.RatePerLitre, f.Amount, f.IsFullTank))
            .ToListAsync(ct);
    }

    [HttpPost]
    public async Task<ActionResult<FillView>> Create(int vehicleId, FillInput input, CancellationToken ct)
    {
        if (await Refuse(vehicleId, input, ct) is { } refusal) return refusal;

        var fill = new Fill
        {
            VehicleId = vehicleId,
            OdometerReading = new OdometerReading { VehicleId = vehicleId, Source = OdometerSource.Fill },
        };
        Apply(fill, input);
        Db.Fills.Add(fill);
        await Db.SaveChangesAsync(ct);

        return Created($"/api/vehicles/{vehicleId}/fills/{fill.Id}", View(fill));
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<FillView>> Update(
        int vehicleId, int id, FillInput input, CancellationToken ct)
    {
        if (await Refuse(vehicleId, input, ct) is { } refusal) return refusal;
        if (await Find(vehicleId, id, ct) is not { } fill) return NotFound();

        Apply(fill, input);
        await Db.SaveChangesAsync(ct);
        return View(fill);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int vehicleId, int id, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is null) return NotFound();
        if (await Find(vehicleId, id, ct) is not { } fill) return NotFound();

        Db.Fills.Remove(fill);
        Db.OdometerReadings.Remove(fill.OdometerReading);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<ActionResult?> Refuse(int vehicleId, FillInput input, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is not { } vehicle) return NotFound();
        if (vehicle.Fuel == FuelType.Electric)
            return Problem("Electric vehicles have no fill-ups.", statusCode: 400);
        // A day of slack for a device clock that is ahead.
        if (input.FilledAt > clock.GetUtcNow().AddDays(1))
            return Problem("The date is in the future.", statusCode: 400);
        return null;
    }

    private Task<Fill?> Find(int vehicleId, int id, CancellationToken ct) =>
        Db.Fills.Include(f => f.OdometerReading)
            .SingleOrDefaultAsync(f => f.Id == id && f.VehicleId == vehicleId, ct);

    private static void Apply(Fill fill, FillInput input)
    {
        fill.FilledAt = input.FilledAt!.Value.ToUniversalTime();
        fill.Litres = input.Litres!.Value;
        fill.RatePerLitre = input.RatePerLitre!.Value;
        fill.Amount = input.Amount!.Value;
        fill.IsFullTank = input.IsFullTank!.Value;
        fill.OdometerReading.Km = input.OdometerKm!.Value;
        fill.OdometerReading.ReadAt = fill.FilledAt;
    }

    private static FillView View(Fill f) => new(
        f.Id, f.FilledAt, f.OdometerReading.Km, f.Litres, f.RatePerLitre, f.Amount, f.IsFullTank);
}
