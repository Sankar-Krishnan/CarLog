using System.ComponentModel.DataAnnotations;
using Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Controllers;

public record ReadingInput([Required, Range(0, 2_000_000)] int? Km);

public record ReadingView(int Id, int Km, DateTimeOffset ReadAt);

/// <summary>
/// Manually entered readings. Readings that came from a fill-up or invoice are changed
/// by editing that record.
/// </summary>
[Route("api/vehicles/{vehicleId:int}/odometer")]
public class OdometerController(AppDbContext db) : VehicleControllerBase(db)
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<ReadingView>>> List(int vehicleId, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is null) return NotFound();

        return await Manual(vehicleId)
            .OrderByDescending(r => r.ReadAt).ThenByDescending(r => r.Id)
            .Select(r => new ReadingView(r.Id, r.Km, r.ReadAt))
            .ToListAsync(ct);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ReadingView>> Update(
        int vehicleId, int id, ReadingInput input, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is null) return NotFound();
        if (await Manual(vehicleId).SingleOrDefaultAsync(r => r.Id == id, ct) is not { } reading)
            return NotFound();

        reading.Km = input.Km!.Value;
        await Db.SaveChangesAsync(ct);
        return new ReadingView(reading.Id, reading.Km, reading.ReadAt);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int vehicleId, int id, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is null) return NotFound();
        if (await Manual(vehicleId).SingleOrDefaultAsync(r => r.Id == id, ct) is not { } reading)
            return NotFound();

        Db.OdometerReadings.Remove(reading);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    private IQueryable<OdometerReading> Manual(int vehicleId) =>
        Db.OdometerReadings.Where(r => r.VehicleId == vehicleId && r.Source == OdometerSource.Manual);
}
