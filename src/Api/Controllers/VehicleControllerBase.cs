using System.Security.Claims;
using Api.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Api.Controllers;

[ApiController]
public abstract class VehicleControllerBase(AppDbContext db) : ControllerBase
{
    protected AppDbContext Db => db;

    protected string OwnerId => User.FindFirstValue(ClaimTypes.NameIdentifier)!;

    /// <summary>The vehicle, or null if it does not exist or belongs to someone else.</summary>
    protected Task<Vehicle?> OwnVehicle(int id, CancellationToken ct) =>
        db.Vehicles.AsNoTracking().SingleOrDefaultAsync(v => v.Id == id && v.OwnerId == OwnerId, ct);
}
