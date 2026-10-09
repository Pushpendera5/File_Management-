# IIS Hosting Requirements (Backend + React UI)

This guide explains what to install on a new Windows PC/server so this project can be hosted on IIS without confusion.

## 1) Required Versions

- Backend target framework: `net10.0`
- Backend runtime model: ASP.NET Core on IIS (InProcess, `AspNetCoreModuleV2`)
- Frontend: static React build (served by IIS)

Install these on host machine:

1. .NET 10 ASP.NET Core Hosting Bundle (x64) (required)
2. IIS Web Server role/features (required)
3. URL Rewrite Module for IIS (required for React SPA route refresh)
4. SQL Server access for backend DB (required)

Optional (only if you will build on the server):

1. .NET 10 SDK (x64)
2. Node.js LTS + npm

## 2) IIS Features To Enable

Enable IIS with these features:

1. Web Server
2. Common HTTP Features (Static Content, Default Document)
3. Security -> Request Filtering
4. WebSocket Protocol (required for alert socket endpoint)
5. Management Tools -> IIS Management Console

Notes:

- Install ASP.NET Core Hosting Bundle after IIS is enabled.
- After hosting bundle install, run `iisreset` once.

## 3) Files You Need To Copy

From this project, copy latest publish outputs:

1. Backend publish folder:
   - `Backend/publish/api-single`
2. Frontend publish folder:
   - `react-app/publish/ui-single`

## 4) IIS Site/App Pool Setup

Recommended setup:

1. Backend site
   - Physical path -> published backend folder
   - App Pool -> `No Managed Code`
   - Port example -> `81`

2. Frontend site
   - Physical path -> published ui folder
   - App Pool -> `No Managed Code`
   - Port example -> `83`

## 5) Backend Environment Variables (Critical)

Set these for backend site (IIS environment variables / in `web.config`):

1. `ASPNETCORE_ENVIRONMENT=Production`
2. `ConnectionStrings__DefaultConnection=...`
3. `Jwt__Issuer=RfidFMS`
4. `Jwt__Audience=RfidFMS.Client`
5. `Jwt__Secret=<strong-random-secret>`

Also keep existing app-specific vars as needed:

- `Cors__AllowAnyOrigin`
- `ReaderRuntime__RunIngressProcessorInWebApp`
- `ReaderRuntime__RunFixedReaderConnectorInWebApp`
- `RfidMovement__SameReaderFileCooldownSeconds`

Important:

- Never use default/sample DB password and JWT secret in production.
- Use a long random secret for `Jwt__Secret`.

## 6) Frontend API URL Mapping

`runtime-config.js` in frontend publish sets API base URL dynamically:

- `window.location.protocol + // + window.location.hostname + :81`

If backend uses a different host/port, update `runtime-config.js` accordingly.

## 7) Network and Firewall

Allow inbound ports used by IIS sites (example: `81`, `83`) in Windows Firewall/network firewall.

## 8) Quick Validation Checklist

After deployment:

1. Backend health endpoint opens:
   - `/api/health`
2. Swagger opens:
   - `/swagger`
3. Frontend loads login/dashboard
4. Browser refresh on frontend routes does not show 404 (URL Rewrite installed)
5. Login works (JWT config correct)

## 9) Common Failure Causes

1. Hosting Bundle missing -> `AspNetCoreModuleV2`/500.x errors
2. `Jwt__Secret` missing or weak -> auth/startup issues
3. Wrong connection string -> backend DB errors
4. URL Rewrite missing -> React route refresh gives 404
5. Port mismatch between frontend runtime config and backend site

## 10) Monitor App Note

`reader-connector-monitor` is a Windows app, not an IIS site.

If deploying monitor on another machine:

1. Use latest publish output from `reader-connector-monitor/publish/win-x64`
2. Because publish was framework-dependent (`--self-contained false`), install .NET Desktop Runtime 10 (x64) on that machine.
