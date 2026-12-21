using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace Api.Tests;

public class FillTests(SqlApp sql) : IClassFixture<SqlApp>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static object Fill(
        int km = 52720, decimal litres = 21.4m, string at = "2026-12-20T20:55:00+05:30") =>
        new { filledAt = at, odometerKm = km, litres, ratePerLitre = 103m, amount = 2204m, isFullTank = true };

    private async Task<(HttpClient Client, string Url)> Vehicle(string user, string fuel = "Petrol")
    {
        var client = sql.ClientFor(user);
        var response = await client.PostAsJsonAsync(
            "/api/vehicles", new { name = "v", type = "Car", fuel, odometerKm = 52340 }, Ct);
        var created = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
        return (client, $"/api/vehicles/{created.GetProperty("id").GetInt32()}");
    }

    private static async Task<JsonElement[]> Get(HttpClient client, string url) =>
        (await client.GetFromJsonAsync<JsonElement[]>(url, Ct))!;

    private static async Task<int> Odometer(HttpClient client) =>
        (await Get(client, "/api/vehicles"))[0].GetProperty("odometerKm").GetInt32();

    private static async Task<int> Id(HttpResponseMessage r) =>
        (await r.Content.ReadFromJsonAsync<JsonElement>(Ct)).GetProperty("id").GetInt32();

    [Fact]
    public async Task A_fill_is_stored_and_moves_the_odometer()
    {
        var (client, url) = await Vehicle("fill-create");

        var response = await client.PostAsJsonAsync($"{url}/fills", Fill(), Ct);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var fill = Assert.Single(await Get(client, $"{url}/fills"));
        Assert.Equal(21.4m, fill.GetProperty("litres").GetDecimal());
        Assert.Equal("2026-12-20T15:25:00+00:00", fill.GetProperty("filledAt").GetString());
        Assert.Equal(52720, await Odometer(client));
    }

    [Fact]
    public async Task Editing_a_fill_corrects_the_odometer()
    {
        var (client, url) = await Vehicle("fill-edit");
        var id = await Id(await client.PostAsJsonAsync($"{url}/fills", Fill(km: 527200), Ct));

        var response = await client.PutAsJsonAsync($"{url}/fills/{id}", Fill(km: 52720), Ct);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(52720, await Odometer(client));
    }

    [Fact]
    public async Task Deleting_a_fill_removes_its_reading_too()
    {
        var (client, url) = await Vehicle("fill-delete");
        var id = await Id(await client.PostAsJsonAsync($"{url}/fills", Fill(), Ct));

        var response = await client.DeleteAsync($"{url}/fills/{id}", Ct);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await Get(client, $"{url}/fills"));
        Assert.Equal(52340, await Odometer(client));
    }

    [Fact]
    public async Task Electric_vehicles_take_no_fills()
    {
        var (client, url) = await Vehicle("fill-ev", "Electric");

        var response = await client.PostAsJsonAsync($"{url}/fills", Fill(), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Zero_litres_and_future_dates_are_rejected()
    {
        var (client, url) = await Vehicle("fill-invalid");

        var zero = await client.PostAsJsonAsync($"{url}/fills", Fill(litres: 0), Ct);
        var future = await client.PostAsJsonAsync($"{url}/fills", Fill(at: "2099-01-01T00:00:00Z"), Ct);

        Assert.Equal(HttpStatusCode.BadRequest, zero.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, future.StatusCode);
        Assert.Empty(await Get(client, $"{url}/fills"));
    }

    [Fact]
    public async Task Someone_elses_records_cannot_be_read_or_changed()
    {
        var (owner, url) = await Vehicle("fill-owner");
        var id = await Id(await owner.PostAsJsonAsync($"{url}/fills", Fill(), Ct));
        var reading = (await Get(owner, $"{url}/odometer"))[0].GetProperty("id").GetInt32();
        var other = sql.ClientFor("fill-intruder");

        foreach (var response in new[]
        {
            await other.GetAsync($"{url}/fills", Ct),
            await other.PostAsJsonAsync($"{url}/fills", Fill(), Ct),
            await other.PutAsJsonAsync($"{url}/fills/{id}", Fill(), Ct),
            await other.DeleteAsync($"{url}/fills/{id}", Ct),
            await other.GetAsync($"{url}/odometer", Ct),
            await other.PutAsJsonAsync($"{url}/odometer/{reading}", new { km = 1 }, Ct),
            await other.DeleteAsync($"{url}/odometer/{reading}", Ct),
        })
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task A_fill_cannot_be_reached_through_another_vehicle()
    {
        var (client, first) = await Vehicle("fill-two");
        var (_, second) = await Vehicle("fill-two");
        var id = await Id(await client.PostAsJsonAsync($"{first}/fills", Fill(), Ct));

        var response = await client.DeleteAsync($"{second}/fills/{id}", Ct);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Manual_readings_can_be_corrected_but_fill_readings_cannot()
    {
        var (client, url) = await Vehicle("odo-edit");
        await client.PostAsJsonAsync($"{url}/fills", Fill(), Ct);
        var manual = Assert.Single(await Get(client, $"{url}/odometer"));
        var manualId = manual.GetProperty("id").GetInt32();
        var fillReadingId = await sql.Query(db => Task.FromResult(
            db.OdometerReadings.Where(r => r.Id > manualId && r.Source == Api.Data.OdometerSource.Fill
                && db.Vehicles.Any(v => v.Id == r.VehicleId && v.OwnerId == "odo-edit"))
              .Select(r => r.Id).Single()));

        var fixedUp = await client.PutAsJsonAsync($"{url}/odometer/{manualId}", new { km = 52000 }, Ct);
        var refused = await client.DeleteAsync($"{url}/odometer/{fillReadingId}", Ct);
        var deleted = await client.DeleteAsync($"{url}/odometer/{manualId}", Ct);

        Assert.Equal(HttpStatusCode.OK, fixedUp.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(52720, await Odometer(client));
    }
}
