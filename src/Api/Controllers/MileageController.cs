using Api.Data;
using Api.Mileage;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Controllers;

[Route("api/vehicles/{vehicleId:int}/mileage")]
public class MileageController(AppDbContext db, TimeProvider clock) : VehicleControllerBase(db)
{
    [HttpGet]
    public async Task<ActionResult<MileageReport>> Get(int vehicleId, CancellationToken ct)
    {
        // Electric vehicles have no mileage.
        if (await OwnVehicle(vehicleId, ct) is not { } vehicle || vehicle.Fuel == FuelType.Electric)
            return NotFound();

        var fills = await Db.Fills
            .Where(f => f.VehicleId == vehicleId)
            .Select(f => new FillData(
                f.Id, f.FilledAt, f.OdometerReading.Km, f.Litres, f.Amount, f.IsFullTank))
            .ToListAsync(ct);

        return MileageCalculator.Calculate(fills, clock.GetUtcNow());
    }
}
