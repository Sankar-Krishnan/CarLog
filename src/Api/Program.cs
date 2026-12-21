using System.Security.Claims;
using System.Text.Json.Serialization;
using Api.Auth;
using Api.Data;
using Api.Decoding;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Enums travel as their names ("Petrol"), never as numbers.
builder.Services.AddControllers().AddJsonOptions(o =>
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false)));
builder.Services.AddSingleton(TimeProvider.System);

// EnableRetryOnFailure covers the first request after Azure SQL has auto-paused.
builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(
    builder.Configuration.GetConnectionString("Default"),
    sql => sql.EnableRetryOnFailure()));

builder.Services.Configure<GeminiOptions>(builder.Configuration.GetSection("Gemini"));
builder.Services.AddHttpClient<IPhotoDecoder, GeminiPhotoDecoder>(c =>
{
    c.BaseAddress = new Uri("https://generativelanguage.googleapis.com/");
    c.Timeout = TimeSpan.FromSeconds(30);
});

builder.Services.AddAuthentication(DevUserAuthHandler.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, DevUserAuthHandler>(DevUserAuthHandler.SchemeName, null);
builder.Services.AddAuthorizationBuilder()
    .SetFallbackPolicy(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());

var app = builder.Build();

if (!app.Environment.IsDevelopment() && !string.IsNullOrWhiteSpace(app.Configuration["Auth:DevUser"]))
    throw new InvalidOperationException("Auth:DevUser is allowed only in Development.");

// The built React app is served from wwwroot.
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapGet("/api/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapGet("/api/health/db", async (AppDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));
app.MapGet("/api/me", (ClaimsPrincipal user) =>
    Results.Ok(new { id = user.FindFirstValue(ClaimTypes.NameIdentifier) }));

// Unknown API paths are 404; every other path belongs to the React router.
app.Map("/api/{**path}", () => Results.NotFound()).AllowAnonymous();
app.MapFallbackToFile("index.html").AllowAnonymous();

app.Run();
