# Vehicle Tracker

Needs .NET 11 SDK, Node 24+, Docker.

```sh
scripts/setup-db.sh               # local SQL Server, connection string, tables (rerun after new migrations)
dotnet run --project src/Api      # API on http://localhost:5065
cd web && npm install && npm run dev   # app on http://localhost:5173
```

Photo reading needs a Gemini API key from a billing-enabled project (the model is `Gemini:Model` in appsettings.json):

```sh
dotnet user-secrets set Gemini:ApiKey "<key>" --project src/Api
```

Tests: `dotnet test` (needs the local SQL Server running) and `cd web && npm test`.
`cd web && npm run build` writes the app into `src/Api/wwwroot`, which the API serves.
