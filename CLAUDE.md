# Vehicle Tracker

Personal web app (single user) to track vehicle maintenance and fuel mileage.
Read `docs/requirements.md` first, then `docs/architecture.md` and `docs/data-model.md`.

## The design is already decided
Wireframes are in `docs/wireframes/`. **Match them.** PNGs are in `docs/wireframes/png/` (look at them),
HTML sources in `docs/wireframes/source/`, screen map and design tokens in `docs/wireframes/README.md`.
Do not invent new screens, features or layouts. If something is missing, ask.

## Stack (use latest stable versions of everything; verify versions before pinning)
- Frontend: React + Vite + TypeScript, Tailwind, Recharts, installable PWA. Mobile-first (390px), plus one desktop dashboard layout.
- Backend: ASP.NET Core Web API (latest .NET), EF Core, SQL Server provider. The API also serves the built React app (one deployable).
- Database: Azure SQL Database free offer (serverless, auto-pause). Cold starts are acceptable. Use EF Core `EnableRetryOnFailure`.
- Hosting: Azure App Service F1 (free) in the user's existing pay-as-you-go subscription. Region: India (Central India or South India; see docs/architecture.md).
- Login required: App Service Authentication ("Easy Auth") with Microsoft Entra ID or Google; the API trusts the authenticated user and scopes all data to that user. No custom login screen. Details in docs/architecture.md.
- Decoding: Gemini API called from the backend only (structured JSON output, validated). Key lives in App Service config / user-secrets, never in the frontend or the repo.
- Raw photo/PDF storage: OPTIONAL, behind an `IFileStore` interface. Default implementation = no-op. Azure Blob later.
- Tests: xUnit for the API, Vitest for the frontend.

## Hard product rules
- Maintenance uses a **"since" model only**: for each part show days since and km since it was last done. No intervals, no "next due", no recommendations, no interval settings.
- Days count from today; km counts from the latest odometer reading.
- Fill-ups can be PARTIAL. Mileage is computed between consecutive FULL-tank fills, summing the litres of every fill in between (see docs/data-model.md). Partial fills show "partial", not a km/l.
- Service invoice odometer: user types it, or adds an optional odometer photo that is decoded; always editable on the review screen.
- Mileage (km/l, cost per km, fuel spend, trend) is for petrol/diesel/CNG vehicles only. **Electric vehicles are maintenance-only**; their odometer is updated manually.
- `odometer_readings` is the single source of "latest odometer". Fills, invoices and manual updates all write to it.
- Photos and invoices are decoded by Gemini, then ALWAYS shown on a review screen the user confirms before saving. Never auto-save decoded data.
- Multiple vehicles with a vehicle switcher.
- "Sample data" badges and sample numbers in the wireframes are mockup-only. Do not ship them.

## Working style
- Build in small vertical slices (e.g. vehicles -> manual fill-up -> mileage view -> photo decoding -> invoices -> since list -> desktop).
- Keep secrets out of git. Add a `.gitignore` first.
- Ask before adding paid services or dependencies beyond the stack above.
