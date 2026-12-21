using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Api.Data;
using Microsoft.EntityFrameworkCore;

namespace Api.Tests;

public class VehicleTests(SqlApp sql) : IClassFixture<SqlApp>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static object Vehicle(
        string name = "Test car", object? type = null, object? fuel = null, int? km = 52340) =>
        new { name, type = type ?? "Car", fuel = fuel ?? "Petrol", registration = "  ", odometerKm = km };

    private static async Task<JsonElement[]> List(HttpClient client) =>
        (await client.GetFromJsonAsync<JsonElement[]>("/api/vehicles", Ct))!;

    [Fact]
    public async Task New_vehicle_is_listed_with_its_odometer()
    {
        var client = sql.ClientFor("list-user");

        var response = await client.PostAsJsonAsync("/api/vehicles", Vehicle(), Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var v = Assert.Single(await List(client));
        Assert.Equal("Test car", v.GetProperty("name").GetString());
        Assert.Equal("Petrol", v.GetProperty("fuel").GetString());
        Assert.Equal(52340, v.GetProperty("odometerKm").GetInt32());
        Assert.Equal(JsonValueKind.Null, v.GetProperty("registration").ValueKind);
    }

    [Theory]
    [InlineData("Car", 7, "Tyres")]
    [InlineData("Bike", 8, "Chain and sprocket")]
    [InlineData("Scooter", 5, "Brake fluid")]
    public async Task Parts_start_from_the_default_list(string type, int count, string expected)
    {
        var client = sql.ClientFor($"parts-{type}");

        await client.PostAsJsonAsync("/api/vehicles", Vehicle(type: type), Ct);

        var parts = await sql.Query(db => db.Parts
            .Where(p => db.Vehicles.Any(v => v.Id == p.VehicleId && v.OwnerId == $"parts-{type}"))
            .Select(p => p.Name)
            .ToListAsync(Ct));
        Assert.Equal(count, parts.Count);
        Assert.Contains(expected, parts);
    }

    [Fact]
    public async Task Latest_odometer_is_the_highest_reading()
    {
        var client = sql.ClientFor("max-user");
        await client.PostAsJsonAsync("/api/vehicles", Vehicle(km: 1000), Ct);
        await sql.Query(async db =>
        {
            var id = await db.Vehicles.Where(v => v.OwnerId == "max-user").Select(v => v.Id).SingleAsync(Ct);
            db.OdometerReadings.AddRange(
                new OdometerReading { VehicleId = id, Km = 1500, ReadAt = DateTimeOffset.UtcNow.AddDays(-9) },
                new OdometerReading { VehicleId = id, Km = 1200, ReadAt = DateTimeOffset.UtcNow });
            return await db.SaveChangesAsync(Ct);
        });

        var v = Assert.Single(await List(client));

        Assert.Equal(1500, v.GetProperty("odometerKm").GetInt32());
    }

    [Fact]
    public async Task Users_see_only_their_own_vehicles()
    {
        await sql.ClientFor("owner-a").PostAsJsonAsync("/api/vehicles", Vehicle(), Ct);

        Assert.Empty(await List(sql.ClientFor("owner-b")));
    }

    public static TheoryData<string> BadBodies => new()
    {
        """{"name":"   ","type":"Car","fuel":"Petrol","odometerKm":1}""",
        """{"name":"x","type":"Truck","fuel":"Petrol","odometerKm":1}""",
        """{"name":"x","type":0,"fuel":"Petrol","odometerKm":1}""",
        """{"name":"x","type":"Car","odometerKm":1}""",
        """{"name":"x","type":"Car","fuel":"Petrol"}""",
        """{"name":"x","type":"Car","fuel":"Petrol","odometerKm":-1}""",
    };

    [Theory]
    [MemberData(nameof(BadBodies))]
    public async Task Invalid_input_is_rejected(string body)
    {
        var client = sql.ClientFor("invalid-user");

        var response = await client.PostAsync(
            "/api/vehicles", new StringContent(body, System.Text.Encoding.UTF8, "application/json"), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(await List(client));
    }
}
