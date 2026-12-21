namespace Api.Data;

public enum VehicleType { Car, Bike, Scooter }

public enum FuelType { Petrol, Diesel, CNG, Electric }

public enum OdometerSource { Fill, Invoice, Manual }

public class Vehicle
{
    public int Id { get; set; }
    public required string OwnerId { get; set; }
    public required string Name { get; set; }
    public VehicleType Type { get; set; }
    public FuelType Fuel { get; set; }
    public string? Registration { get; set; }
    public string? Notes { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public List<Part> Parts { get; } = [];
    public List<OdometerReading> OdometerReadings { get; } = [];
}

public class Part
{
    public int Id { get; set; }
    public int VehicleId { get; set; }
    public required string Name { get; set; }
    public int SortOrder { get; set; }
}

/// <summary>The only source of "latest odometer": the highest km for a vehicle.</summary>
public class OdometerReading
{
    public int Id { get; set; }
    public int VehicleId { get; set; }
    public int Km { get; set; }
    public DateTimeOffset ReadAt { get; set; }
    public OdometerSource Source { get; set; }
}

public class Fill
{
    public int Id { get; set; }
    public int VehicleId { get; set; }
    public DateTimeOffset FilledAt { get; set; }
    public int OdometerReadingId { get; set; }
    public OdometerReading OdometerReading { get; set; } = null!;
    public decimal Litres { get; set; }
    public decimal RatePerLitre { get; set; }
    public decimal Amount { get; set; }
    public bool IsFullTank { get; set; }
}
