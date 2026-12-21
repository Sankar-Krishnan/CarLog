namespace Api.Decoding;

public class GeminiOptions
{
    /// <summary>From user-secrets or App Service settings. Never in the repository.</summary>
    public string? ApiKey { get; set; }

    public string Model { get; set; } = "";
}
