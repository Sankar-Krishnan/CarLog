namespace Api.Mileage;

public record FillData(
    int Id, DateTimeOffset FilledAt, int OdometerKm, decimal Litres, decimal Amount, bool IsFullTank);

/// <summary>Distance, fuel and money between a full tank and the one before it.</summary>
public record Span(int Km, decimal Litres, decimal Amount)
{
    public decimal KmPerLitre => Km / Litres;
}

public record FillMileage(
    int Id, DateTimeOffset FilledAt, int OdometerKm, decimal Litres, decimal Amount,
    bool IsFullTank, Span? Span);

public record MileageReport(
    decimal? AverageKmPerLitre, decimal? CostPerKm, decimal SpendLast30Days,
    IReadOnlyList<FillMileage> Fills);

/// <summary>The mileage rules in docs/requirements.md.</summary>
public static class MileageCalculator
{
    private static readonly TimeSpan India = new(5, 30, 0);

    public static MileageReport Calculate(IEnumerable<FillData> fills, DateTimeOffset now)
    {
        var ordered = fills.OrderBy(f => f.OdometerKm).ThenBy(f => f.FilledAt).ToList();
        var rows = new List<FillMileage>(ordered.Count);

        FillData? lastFull = null;
        decimal litres = 0, amount = 0;
        foreach (var fill in ordered)
        {
            litres += fill.Litres;
            amount += fill.Amount;
            Span? span = null;
            if (fill.IsFullTank)
            {
                // Two fills at the same odometer give no distance, so no figure.
                if (lastFull is not null && fill.OdometerKm > lastFull.OdometerKm)
                    span = new Span(fill.OdometerKm - lastFull.OdometerKm, litres, amount);
                lastFull = fill;
                litres = amount = 0;
            }
            rows.Add(new FillMileage(
                fill.Id, fill.FilledAt, fill.OdometerKm, fill.Litres, fill.Amount, fill.IsFullTank, span));
        }

        var spans = rows.Select(r => r.Span).OfType<Span>().ToList();
        decimal km = spans.Sum(s => s.Km);

        // Today and the 29 days before it, as dates in India.
        var today = now.ToOffset(India).Date;
        var spend = ordered
            .Where(f => f.FilledAt.ToOffset(India).Date > today.AddDays(-30))
            .Sum(f => f.Amount);

        rows.Reverse();
        return new MileageReport(
            spans.Count > 0 ? km / spans.Sum(s => s.Litres) : null,
            spans.Count > 0 ? spans.Sum(s => s.Amount) / km : null,
            spend,
            rows);
    }
}
