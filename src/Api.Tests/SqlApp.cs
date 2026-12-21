using Api.Data;
using Api.Decoding;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Api.Tests;

/// <summary>
/// The API against a throwaway database on the local SQL Server (scripts/setup-db.sh).
/// The database is created from the real migrations and dropped afterwards.
/// </summary>
public class SqlApp : IAsyncLifetime
{
    private readonly string _connection = new SqlConnectionStringBuilder(
        new ConfigurationBuilder()
            .AddUserSecrets<Program>()
            .AddEnvironmentVariables()
            .Build()
            .GetConnectionString("Default")
        ?? throw new InvalidOperationException("No connection string. Run scripts/setup-db.sh first."))
    {
        InitialCatalog = $"CarLogTests_{Guid.NewGuid():N}",
    }.ConnectionString;

    private readonly List<WebApplicationFactory<Program>> _apps = [];

    public HttpClient ClientFor(string user, IPhotoDecoder? decoder = null)
    {
        var app = App(user);
        // Tests never call the real Gemini.
        app = app.WithWebHostBuilder(b => b.ConfigureTestServices(
            s => s.AddSingleton<IPhotoDecoder>(decoder ?? new FakeDecoder())));
        _apps.Add(app);
        return app.CreateClient();
    }

    public async Task<T> Query<T>(Func<AppDbContext, Task<T>> query)
    {
        using var app = App("query");
        using var scope = app.Services.CreateScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    private WebApplicationFactory<Program> App(string user) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Development");
            b.UseSetting("ConnectionStrings:Default", _connection);
            b.UseSetting("Auth:DevUser", user);
            b.UseSetting("Logging:LogLevel:Default", "Warning");
        });

    public async ValueTask InitializeAsync() => await Query(async db =>
    {
        await db.Database.MigrateAsync();
        return true;
    });

    public async ValueTask DisposeAsync()
    {
        await Query(db => db.Database.EnsureDeletedAsync());
        foreach (var app in _apps) await app.DisposeAsync();
    }
}
