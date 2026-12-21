using System.Net;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Api.Tests;

public class SkeletonTests
{
    private static WebApplicationFactory<Program> App(string environment, string? devUser = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment(environment);
            b.UseSetting("ConnectionStrings:Default", "Server=unused");
            if (devUser is not null) b.UseSetting("Auth:DevUser", devUser);
        });

    private static CancellationToken Ct => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Health_is_open_without_sign_in()
    {
        using var app = App("Production");
        var response = await app.CreateClient().GetAsync("/api/health", Ct);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Api_rejects_anonymous_requests_outside_development()
    {
        using var app = App("Production");
        var response = await app.CreateClient().GetAsync("/api/me", Ct);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Development_signs_in_the_fake_user()
    {
        using var app = App("Development", "test-user");
        var body = await app.CreateClient().GetStringAsync("/api/me", Ct);
        Assert.Contains("test-user", body);
    }

    [Fact]
    public void Fake_user_stops_startup_outside_development()
    {
        using var app = App("Production", "test-user");
        Assert.ThrowsAny<Exception>(() => app.CreateClient());
    }

    [Fact]
    public async Task Unknown_api_path_is_not_found()
    {
        using var app = App("Development", "test-user");
        var response = await app.CreateClient().GetAsync("/api/nope", Ct);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
