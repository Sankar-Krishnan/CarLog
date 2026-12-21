using System.Net.Http.Json;
using System.Text.Json;
using Api.Mileage;

namespace Api.Tests;

public class MileageCalculatorTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 20, 12, 0, 0, TimeSpan.Zero);

    private static FillData Fill(string day, int km, decimal litres, decimal amount, bool full = true) =>
        new(km, DateTimeOffset.Parse($"{day}T12:00:00+05:30"), km, litres, amount, full);

    /// <summary>The figures on the Mileage wireframe; 50,300 km is the baseline behind them.</summary>
    [Fact]
    public void Matches_the_wireframe()
    {
        var report = MileageCalculator.Calculate(
        [
            Fill("2026-09-10", 50300, 22m, 2266),
            Fill("2026-10-03", 50720, 22.8m, 2348),
            Fill("2026-10-25", 51120, 21.2m, 2184),
            Fill("2026-11-11", 51540, 23.0m, 2369),
            Fill("2026-11-29", 51950, 22.4m, 2307),
            Fill("2026-12-18", 52340, 21.9m, 2256),
        ], Now);

        Assert.Equal(
            [17.8m, 18.3m, 18.3m, 18.9m, 18.4m],
            report.Fills.Take(5).Select(f => Math.Round(f.Span!.KmPerLitre, 1)));
        Assert.Null(report.Fills[^1].Span);
        Assert.Equal(4563m, report.SpendLast30Days);
    }

    [Fact]
    public void Partial_fills_roll_into_the_next_full_tank()
    {
        var report = MileageCalculator.Calculate(
        [
            Fill("2026-12-01", 1000, 30, 3000),
            Fill("2026-12-05", 1200, 10, 1000, full: false),
            Fill("2026-12-09", 1600, 30, 3300),
        ], Now);

        Assert.Equal(new Span(600, 40, 4300), report.Fills[0].Span);
        Assert.Null(report.Fills[1].Span);
        Assert.Equal(15m, report.AverageKmPerLitre);
        Assert.Equal(4300m / 600, report.CostPerKm);
    }

    [Fact]
    public void Average_is_total_km_over_total_litres_not_a_mean_of_figures()
    {
        var report = MileageCalculator.Calculate(
        [
            Fill("2026-12-01", 0, 1, 100),
            Fill("2026-12-02", 100, 10, 1000),
            Fill("2026-12-03", 700, 30, 3000),
        ], Now);

        Assert.Equal(17.5m, report.AverageKmPerLitre); // not (10 + 20) / 2
    }

    [Fact]
    public void A_first_full_tank_and_earlier_partials_give_no_figure()
    {
        var report = MileageCalculator.Calculate(
        [
            Fill("2026-12-01", 1000, 5, 500, full: false),
            Fill("2026-12-02", 1100, 30, 3000),
        ], Now);

        Assert.All(report.Fills, f => Assert.Null(f.Span));
        Assert.Null(report.AverageKmPerLitre);
        Assert.Null(report.CostPerKm);
        Assert.Equal(3500m, report.SpendLast30Days);
    }

    [Fact]
    public void Same_odometer_twice_does_not_divide_by_zero()
    {
        var report = MileageCalculator.Calculate(
            [Fill("2026-12-01", 1000, 30, 3000), Fill("2026-12-02", 1000, 1, 100)], Now);

        Assert.Null(report.AverageKmPerLitre);
    }

    [Fact]
    public void Thirty_days_are_counted_as_dates_in_India()
    {
        var report = MileageCalculator.Calculate(
            [Fill("2026-11-20", 1, 1, 100), Fill("2026-11-21", 2, 1, 200)], Now);

        Assert.Equal(200m, report.SpendLast30Days);
    }
}

public class MileageApiTests(SqlApp sql) : IClassFixture<SqlApp>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static async Task<string> Vehicle(HttpClient client, string fuel)
    {
        var response = await client.PostAsJsonAsync(
            "/api/vehicles", new { name = "v", type = "Car", fuel, odometerKm = 1000 }, Ct);
        var created = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
        return $"/api/vehicles/{created.GetProperty("id").GetInt32()}";
    }

    [Fact]
    public async Task Report_is_built_from_saved_fills()
    {
        var client = sql.ClientFor("mileage-user");
        var url = await Vehicle(client, "Petrol");
        foreach (var (day, km) in new[] { ("01", 1000), ("05", 1500) })
            await client.PostAsJsonAsync($"{url}/fills", new
            {
                filledAt = $"2026-12-{day}T10:00:00+05:30", odometerKm = km,
                litres = 25m, ratePerLitre = 100m, amount = 2500m, isFullTank = true,
            }, Ct);

        var report = await client.GetFromJsonAsync<JsonElement>($"{url}/mileage", Ct);

        Assert.Equal(20m, report.GetProperty("averageKmPerLitre").GetDecimal());
        Assert.Equal(5m, report.GetProperty("costPerKm").GetDecimal());
        var newest = report.GetProperty("fills")[0].GetProperty("span");
        Assert.Equal(500, newest.GetProperty("km").GetInt32());
    }

    [Fact]
    public async Task Electric_vehicles_and_other_users_get_nothing()
    {
        var client = sql.ClientFor("mileage-ev");
        var electric = await Vehicle(client, "Electric");
        var petrol = await Vehicle(client, "Petrol");

        var ev = await client.GetAsync($"{electric}/mileage", Ct);
        var other = await sql.ClientFor("mileage-other").GetAsync($"{petrol}/mileage", Ct);

        Assert.Equal(System.Net.HttpStatusCode.NotFound, ev.StatusCode);
        Assert.Equal(System.Net.HttpStatusCode.NotFound, other.StatusCode);
    }
}
