using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Api.Decoding;
using Microsoft.Extensions.Options;

namespace Api.Tests;

public class FakeDecoder : IPhotoDecoder
{
    public PumpReading? Pump { get; set; } = new(21.4m, 103m, 2204.2m);
    public int? Km { get; set; } = 52720;
    public bool OdometerFails { get; set; }
    public bool IsConfigured { get; set; } = true;

    public Task<PumpReading> ReadPump(Image photo, CancellationToken ct) =>
        Pump is null ? throw new DecodingException("down") : Task.FromResult(Pump);

    public Task<int?> ReadOdometer(Image photo, CancellationToken ct) =>
        OdometerFails ? throw new DecodingException("down") : Task.FromResult(Km);
}

public class DecodeApiTests(SqlApp sql) : IClassFixture<SqlApp>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private static readonly object Jpeg = new { data = new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 } };

    private async Task<(HttpClient Client, string Url)> Vehicle(FakeDecoder decoder, string fuel = "Petrol")
    {
        var client = sql.ClientFor($"decode-{Guid.NewGuid():N}", decoder);
        var response = await client.PostAsJsonAsync(
            "/api/vehicles", new { name = "v", type = "Car", fuel, odometerKm = 1 }, Ct);
        var created = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
        return (client, $"/api/vehicles/{created.GetProperty("id").GetInt32()}/fills");
    }

    private static async Task<(HttpStatusCode, JsonElement)> Decode(HttpClient client, string url, object body)
    {
        var response = await client.PostAsJsonAsync($"{url}/decode", body, Ct);
        return (response.StatusCode, await response.Content.ReadFromJsonAsync<JsonElement>(Ct));
    }

    [Fact]
    public async Task Returns_a_draft_and_saves_nothing()
    {
        var (client, url) = await Vehicle(new FakeDecoder());

        var (status, draft) = await Decode(client, url, new { pump = Jpeg, odometer = Jpeg });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(21.4m, draft.GetProperty("litres").GetDecimal());
        Assert.Equal(52720, draft.GetProperty("odometerKm").GetInt32());
        Assert.Empty(draft.GetProperty("warnings").EnumerateArray());
        Assert.Empty((await client.GetFromJsonAsync<JsonElement[]>(url, Ct))!);
    }

    [Fact]
    public async Task Implausible_and_unread_values_are_blanked_with_a_warning()
    {
        var (client, url) = await Vehicle(new FakeDecoder { Pump = new(9999m, null, 2204m), Km = -5 });

        var (_, draft) = await Decode(client, url, new { pump = Jpeg, odometer = Jpeg });

        Assert.Equal(JsonValueKind.Null, draft.GetProperty("litres").ValueKind);
        Assert.Equal(JsonValueKind.Null, draft.GetProperty("odometerKm").ValueKind);
        Assert.Equal(2204m, draft.GetProperty("amount").GetDecimal());
        Assert.Equal(3, draft.GetProperty("warnings").GetArrayLength());
    }

    [Fact]
    public async Task One_failed_photo_still_returns_the_other()
    {
        var (client, url) = await Vehicle(new FakeDecoder { OdometerFails = true });

        var (status, draft) = await Decode(client, url, new { pump = Jpeg, odometer = Jpeg });

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(2204.2m, draft.GetProperty("amount").GetDecimal());
        Assert.Single(draft.GetProperty("warnings").EnumerateArray());
    }

    [Fact]
    public async Task Failures_are_reported()
    {
        var (down, downUrl) = await Vehicle(new FakeDecoder { Pump = null });
        var (unset, unsetUrl) = await Vehicle(new FakeDecoder { IsConfigured = false });
        var (ok, okUrl) = await Vehicle(new FakeDecoder());
        var (ev, evUrl) = await Vehicle(new FakeDecoder(), "Electric");

        Assert.Equal(HttpStatusCode.BadGateway, (await Decode(down, downUrl, new { pump = Jpeg })).Item1);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await Decode(unset, unsetUrl, new { pump = Jpeg })).Item1);
        Assert.Equal(HttpStatusCode.BadRequest, (await Decode(ok, okUrl, new { })).Item1);
        Assert.Equal(HttpStatusCode.BadRequest,
            (await Decode(ok, okUrl, new { pump = new { data = Encoding.UTF8.GetBytes("<svg/>") } })).Item1);
        Assert.Equal(HttpStatusCode.BadRequest, (await Decode(ev, evUrl, new { pump = Jpeg })).Item1);
    }
}

public class GeminiPhotoDecoderTests
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    private class Stub(HttpStatusCode status, string reply) : HttpMessageHandler
    {
        public string? Sent { get; private set; }
        public string? Key { get; private set; }

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct)
        {
            Sent = await r.Content!.ReadAsStringAsync(ct);
            Key = r.Headers.GetValues("x-goog-api-key").Single();
            return new(status) { Content = new StringContent(reply, Encoding.UTF8, "application/json") };
        }
    }

    private static GeminiPhotoDecoder Decoder(Stub stub) => new(
        new HttpClient(stub) { BaseAddress = new Uri("https://gemini.test/") },
        Options.Create(new GeminiOptions { ApiKey = "test-key", Model = "test-model" }));

    private static string Reply(string text) => JsonSerializer.Serialize(new
    {
        status = "completed",
        steps = new object[]
        {
            new { type = "thought" },
            new { type = "model_output", content = new[] { new { type = "text", text } } },
        },
    });

    private static readonly Image Photo = new([1, 2, 3], "image/jpeg");

    [Fact]
    public async Task Asks_for_no_storage_and_reads_the_reply()
    {
        var stub = new Stub(HttpStatusCode.OK, Reply("""{"litres":21.4,"ratePerLitre":103,"amount":null}"""));

        var reading = await Decoder(stub).ReadPump(Photo, Ct);

        Assert.Equal(new PumpReading(21.4m, 103m, null), reading);
        Assert.Equal("test-key", stub.Key);
        var sent = JsonDocument.Parse(stub.Sent!).RootElement;
        Assert.False(sent.GetProperty("store").GetBoolean());
        Assert.Equal("test-model", sent.GetProperty("model").GetString());
        Assert.Equal("AQID", sent.GetProperty("input")[1].GetProperty("data").GetString());
    }

    [Theory]
    [InlineData(HttpStatusCode.TooManyRequests, "{}")]
    [InlineData(HttpStatusCode.OK, "{}")]
    [InlineData(HttpStatusCode.OK, "not json")]
    public async Task Bad_replies_become_decoding_errors(HttpStatusCode status, string reply)
    {
        await Assert.ThrowsAsync<DecodingException>(
            () => Decoder(new Stub(status, reply)).ReadOdometer(Photo, Ct));
    }
}
