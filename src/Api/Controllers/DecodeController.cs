using System.ComponentModel.DataAnnotations;
using Api.Data;
using Api.Decoding;
using Microsoft.AspNetCore.Mvc;

namespace Api.Controllers;

public record Photo([Required] byte[]? Data);

/// <summary>JSON rather than a form upload, so another site cannot post here with the user's cookie.</summary>
public record FillPhotos(Photo? Pump, Photo? Odometer);

/// <summary>Values to check on the review screen. Nothing here has been saved.</summary>
public record FillDraft(
    decimal? Litres, decimal? RatePerLitre, decimal? Amount, int? OdometerKm,
    IReadOnlyList<string> Warnings);

[Route("api/vehicles/{vehicleId:int}/fills/decode")]
public class DecodeController(AppDbContext db, IPhotoDecoder decoder, ILogger<DecodeController> log)
    : VehicleControllerBase(db)
{
    private const int MaxPhotoBytes = 5 * 1024 * 1024;

    [HttpPost]
    [RequestSizeLimit(15 * 1024 * 1024)]
    public async Task<ActionResult<FillDraft>> Decode(int vehicleId, FillPhotos photos, CancellationToken ct)
    {
        if (await OwnVehicle(vehicleId, ct) is not { } vehicle) return NotFound();
        if (vehicle.Fuel == FuelType.Electric)
            return Problem("Electric vehicles have no fill-ups.", statusCode: 400);
        if (photos.Pump is null && photos.Odometer is null)
            return Problem("Add at least one photo.", statusCode: 400);

        Image? pumpImage = null, odometerImage = null;
        if (photos.Pump is not null && (pumpImage = Check(photos.Pump)) is null ||
            photos.Odometer is not null && (odometerImage = Check(photos.Odometer)) is null)
            return Problem("Photos must be JPEG, PNG or WebP, up to 5 MB.", statusCode: 400);

        if (!decoder.IsConfigured)
            return Problem("Photo reading is not set up.", statusCode: 503);

        var warnings = new List<string>();
        var pumpTask = Try(pumpImage, decoder.ReadPump, "pump", ct);
        var odometerTask = Try(odometerImage, async (i, c) => new Km(await decoder.ReadOdometer(i, c)), "odometer", ct);
        var pump = await pumpTask;
        var odometer = await odometerTask;

        var attempted = new[] { pumpImage, odometerImage }.Count(i => i is not null);
        var failed = (pumpImage is not null && pump is null ? 1 : 0)
            + (odometerImage is not null && odometer is null ? 1 : 0);
        if (failed == attempted)
            return Problem("Could not read the photos.", statusCode: 502);

        decimal? litres = null, rate = null, amount = null;
        if (pumpImage is not null)
        {
            // The same limits as saving a fill-up.
            litres = Within(pump?.Litres, 0.001m, 500, 3, "litres", warnings);
            rate = Within(pump?.RatePerLitre, 0.01m, 1000, 2, "rate", warnings);
            amount = Within(pump?.Amount, 0.01m, 100_000, 2, "amount", warnings);
        }
        int? km = null;
        if (odometerImage is not null)
        {
            km = odometer?.Value is >= 0 and <= 2_000_000 ? odometer.Value : null;
            if (km is null) warnings.Add("could not read the odometer, type it in");
        }

        return new FillDraft(litres, rate, amount, km, warnings);
    }

    private record Km(int? Value);

    private async Task<T?> Try<T>(
        Image? image, Func<Image, CancellationToken, Task<T>> read, string name, CancellationToken ct)
        where T : class
    {
        if (image is null) return null;
        try
        {
            return await read(image, ct);
        }
        catch (DecodingException e)
        {
            log.LogWarning(e, "Reading the {Photo} photo failed", name);
            return null;
        }
    }

    private static decimal? Within(
        decimal? value, decimal min, decimal max, int places, string name, List<string> warnings)
    {
        if (value >= min && value <= max) return Math.Round(value.Value, places);
        warnings.Add($"could not read the {name}, type it in");
        return null;
    }

    private static Image? Check(Photo photo)
    {
        var data = photo.Data!;
        if (data.Length > MaxPhotoBytes) return null;
        ReadOnlySpan<byte> b = data;
        var type =
            b.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]) ? "image/jpeg" :
            b.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47]) ? "image/png" :
            b.Length > 12 && b.StartsWith("RIFF"u8) && b[8..12].SequenceEqual("WEBP"u8) ? "image/webp" :
            null;
        return type is null ? null : new Image(data, type);
    }
}
