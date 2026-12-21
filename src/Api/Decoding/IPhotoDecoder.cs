namespace Api.Decoding;

/// <summary>An uploaded photo whose type was checked from its bytes.</summary>
public record Image(byte[] Data, string MimeType);

/// <summary>What the model read. Null means it could not read that value. Not yet validated.</summary>
public record PumpReading(decimal? Litres, decimal? RatePerLitre, decimal? Amount);

public class DecodingException(string message, Exception? inner = null) : Exception(message, inner);

public interface IPhotoDecoder
{
    bool IsConfigured { get; }

    Task<PumpReading> ReadPump(Image photo, CancellationToken ct);

    Task<int?> ReadOdometer(Image photo, CancellationToken ct);
}
