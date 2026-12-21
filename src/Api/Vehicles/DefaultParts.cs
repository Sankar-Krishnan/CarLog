using Api.Data;

namespace Api.Vehicles;

/// <summary>Starting part list per vehicle type (docs/requirements.md).</summary>
public static class DefaultParts
{
    public static IReadOnlyList<string> For(VehicleType type) => type switch
    {
        VehicleType.Car =>
        [
            "Tyres", "Front brake pads", "Air filter", "Engine oil & oil filter",
            "Cabin filter", "Wiper blades", "Coolant",
        ],
        VehicleType.Bike =>
        [
            "Engine oil", "Air filter", "Chain and sprocket", "Front brake pads",
            "Rear brake pads", "Front tyre", "Rear tyre", "Coolant",
        ],
        VehicleType.Scooter =>
        [
            "Brake fluid", "Front brake pads", "Rear brake pads", "Front tyre", "Rear tyre",
        ],
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, null),
    };
}
