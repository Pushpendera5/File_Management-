# RFID File Tracking & Management System

Know where every physical file is, who has it, and when it moved.

This system tags paper files with RFID and tracks them from registration to destruction. It combines a web portal, an Android handheld app, fixed gate readers and a USB desktop reader, all backed by one SQL Server database. It runs on your own servers and local network.

**Suited to:** government and defence offices, record rooms, courts, hospitals, banks, universities and any organisation that manages large volumes of physical files.

## What it solves

| Problem | How the system helps |
|---|---|
| Files are hard to find | Each file is recorded against a location, compactor, rack and shelf, and can be located with a handheld reader |
| No record of who has a file | Issue, deposit and transfer are confirmed with the receiving employee's own login |
| Files leave without permission | Gate readers raise an alert when a file that has not been issued is detected |
| Stock checks take too long | Staff scan shelves with a handheld reader to identify found, missing and misplaced files |
| Weak audit trail | Circulation history, user activity and audit logs are stored centrally |

## Features

**File management**
- File registration with RFID tag (EPC) mapping
- Search, view and modify file records
- Duplicate RFID tag checks
- Approval workflow for file modification, renewal and destruction

**Circulation**
- Issue, deposit and transfer files between employees
- Transfer files between storage locations
- Expected return dates and full circulation history

**RFID and security**
- Fixed, desktop and handheld reader mapping
- File movement tracking and reader monitoring
- On-screen alerts for unauthorised movement, with a log to acknowledge and close them

**Inventory**
- Inventory sessions with audited, missing and mislocated file views
- Offline scanning on the handheld after a data sync

**Reports**
- File, tagging, issue/deposit, individual file, renewal, destruction, user, employee activity and unauthorised movement reports
- Export utilities for Excel, CSV and print/PDF

**Administration**
- Role and user permissions by module and action
- Department-based data visibility
- Masters for departments, locations, compactors, racks, shelves, ranks and readers

## Components

| Component | Folder | Technology |
|---|---|---|
| Backend API | [`Backend/`](Backend/) | ASP.NET Core (.NET 10), SQL Server, JWT |
| Web portal | [`react-app/`](react-app/) | React 18, Vite, Bootstrap 5 |
| Handheld app | [`Apk/`](Apk/) | Flutter, SQLite, Android UHF SDK |
| Fixed reader connector | [`reader-connector-monitor/`](reader-connector-monitor/) | .NET 10 Windows Forms |
| Desktop reader agent | [`Backend/IDT107 New Application/`](Backend/IDT107%20New%20Application/) | .NET 8, local WebSocket |

```mermaid
flowchart LR
    G[Fixed gate readers] --> C[Reader connector]
    C --> DB[(SQL Server)]
    U[USB desktop reader] --> A[Desktop agent]
    A --> W[Web portal]
    W <--> API[Backend API]
    API <--> DB
    API -->|File data sync| H[Android handheld]
```

Handheld scan results and location changes are stored on the device. They are not uploaded to the server in the current version.

## Requirements

**Server**
- Windows with IIS, including the WebSocket Protocol feature
- .NET 10 ASP.NET Core Hosting Bundle
- IIS URL Rewrite Module
- Microsoft SQL Server

**Hardware**
- UHF RFID tags
- Fixed UHF readers for gates, a USB desktop reader for tagging, and an Android UHF handheld

The integrations use the vendor SDKs included in this repository. Other reader models may need additional integration work.

**Development:** .NET 10 SDK, Node.js LTS and Flutter with Dart 3.12.2 or later.

## Getting started

### 1. Database

Run [`Backend/database/schema.sql`](Backend/database/schema.sql) on SQL Server. It creates the `RfidFMSDb` database. Create the first administrator account as part of installation.

### 2. Configuration

Copy each example file and enter your own values:

| Copy from | To |
|---|---|
| `Backend/appsettings.example.json` | `Backend/appsettings.json` |
| `Backend/appsettings.Production.example.json` | `Backend/appsettings.Production.json` |
| `Backend/web.config.example` | `Backend/web.config` |
| `reader-connector-monitor/appsettings.example.json` | `reader-connector-monitor/appsettings.json` |

Set the connection string and a random JWT secret of at least 32 characters. The API does not start without a valid secret. Never commit the real configuration files.

### 3. Backend

```bash
cd Backend
dotnet run --launch-profile http
```

The API runs at `http://localhost:5263`, with Swagger at `/swagger` and a health check at `/api/health`.

### 4. Web portal

For local development, set `apiBaseUrl` in `react-app/public/runtime-config.js` to `http://localhost:5263`, then run:

```bash
cd react-app
npm install
npm run dev
```

### 5. Handheld app

```bash
cd Apk
flutter pub get
flutter build apk --release --dart-define=API_BASE_URL=http://YOUR_SERVER:81
```

### 6. Reader connector (Windows)

```bash
cd reader-connector-monitor
dotnet run
```

## Production deployment

See [IIS_HOSTING_REQUIREMENTS.md](IIS_HOSTING_REQUIREMENTS.md) for IIS setup, ports, environment variables and a validation checklist.

Before going live, use unique credentials, restrict CORS to your portal address, enable HTTPS and limit network access to the server.

## Documentation

- [Web portal manual](Manuals/01_Daphne_Systems_File_Management_Web_Portal_Manual.pdf)
- [Handheld app manual](Manuals/02_Daphne_Systems_Handheld_RFID_Mobile_App_Manual.pdf)
- [Desktop reader and monitor manual](Manuals/03_Daphne_Systems_Desktop_RFID_Reader_and_Monitor_Manual.pdf)
- [Developer module guide](PROJECT_MODULE_GUIDE.md)

## Demo and enquiries

For a demonstration, quotation or customisation, contact the repository owner through their [GitHub profile](https://github.com/Pushpendera5).

## Licence

Designed and developed by Daphne Systems Private Limited. No open-source licence is granted. Contact the owner for permission to use, copy or distribute this software. Third-party SDKs and libraries remain under their own licences.
