using Microsoft.EntityFrameworkCore;

namespace Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<Part> Parts => Set<Part>();
    public DbSet<OdometerReading> OdometerReadings => Set<OdometerReading>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<Vehicle>(v =>
        {
            v.Property(x => x.OwnerId).HasMaxLength(200);
            v.Property(x => x.Name).HasMaxLength(60);
            v.Property(x => x.Type).HasConversion<string>().HasMaxLength(20);
            v.Property(x => x.Fuel).HasConversion<string>().HasMaxLength(20);
            v.Property(x => x.Registration).HasMaxLength(20);
            v.Property(x => x.Notes).HasMaxLength(500);
            v.HasIndex(x => x.OwnerId);
        });
        model.Entity<Part>().Property(x => x.Name).HasMaxLength(60);
        model.Entity<OdometerReading>(r =>
        {
            r.Property(x => x.Source).HasConversion<string>().HasMaxLength(20);
            r.HasIndex(x => new { x.VehicleId, x.Km });
        });
    }
}
