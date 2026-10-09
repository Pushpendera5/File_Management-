# Project Module Guide

This document explains the full project structure, the role of each major module, how the modules connect to one another, and what should be understood before working on the system.

## 1. Project Overview

This workspace contains a full document/file tracking system built as a multi-part solution:

- Backend API: ASP.NET Core service with SQL Server integration
- React frontend: web UI for operations and administration
- Flutter mobile app: client application for mobile use
- Windows monitor service: reader/connector monitoring tool
- Shared assets: CSS, JavaScript, and deployment scripts

The system is designed for RFID-based file movement tracking, inventory management, circulation operations, security auditing, and reporting.

## 2. Main Folder Structure

### Root folders

- Backend/: ASP.NET Core backend API and deployment assets
- react-app/: React-based web frontend
- Apk/: Flutter mobile application
- reader-connector-monitor/: Windows desktop monitor/connector app
- assets/: static CSS/JS resources used by the web app
- dist/: build output or generated artifacts

## 3. Backend Module (Backend/)

### Purpose

The backend is the core business service of the project. It exposes APIs for authentication, file management, circulation, inventory, RFID events, security tracking, reporting, and user management.

### Main entry point

- Backend/Program.cs

### What it does

- Configures ASP.NET Core services and middleware
- Sets up JWT authentication and authorization
- Configures CORS for the React frontend
- Registers SQL repository and background workers
- Enables Swagger documentation
- Serves API endpoints for frontend and mobile clients
- Runs background processing for RFID ingestion and fixed reader connectors

### Important configuration files

- Backend/appsettings.json: base runtime settings
- Backend/appsettings.Production.json: production overrides
- Backend/web.config: IIS hosting configuration
- Backend/publish-backend.config.json: publish settings

### Key architectural ideas

- The backend is not just a simple CRUD API; it also hosts real-time and background workflows related to RFID readers.
- It uses SQL Server heavily and depends on repository and service-oriented patterns.
- Authentication is JWT-based and protected by strong secret rules.
- The API is protected by rate limiting and origin/referer validation.

### Key responsibilities

- User login and authentication
- File lifecycle operations
- Movement and circulation tracking
- Inventory reconciliation
- RFID event processing
- Security auditing and unauthorized movement detection
- Report generation
- Background worker processing for reader connectors

### Notes for developers

When changing backend logic, always check:

- the API route definitions in the backend source
- the SQL schema or repository logic
- the frontend expectations for request/response shape
- environment variables and connection strings for deployment

## 4. React Frontend Module (react-app/)

### Purpose

The React app is the primary web interface for business users. It provides pages for file handling, circulation, inventory, master data, RFID monitoring, reports, security logs, and user administration.

### Main entry points

- react-app/src/main.jsx
- react-app/src/App.jsx
- react-app/src/routes/AppRoutes.jsx

### Main folders

- react-app/src/pages/: page-level components for each business module
- react-app/src/components/: reusable UI building blocks
- react-app/src/layouts/: base app layout and auth layout
- react-app/src/services/: API and integration services
- react-app/src/hooks/: custom React hooks
- react-app/src/utils/: helper functions and permissions logic
- react-app/src/routes/: route definitions and access control

### Architecture

The frontend uses:

- React Router for navigation
- Bootstrap-based UI styling
- service modules for API calls
- permission-based route handling

### Route structure

The route map in AppRoutes.jsx defines major module groups such as:

- /login
- /hub
- /dashboard
- /file-management
- /master
- /circulation
- /inventory
- /rfid
- /reports
- /security
- /user-management

### Important modules inside the frontend

- File management pages
- Circulation pages
- Inventory pages
- RFID management pages
- Reports pages
- Security tracking pages
- User management pages

### Important notes

- The application uses session/local storage for authentication and permissions.
- Route protection is enforced based on token validity and user permissions.
- API base URL is expected to be supplied dynamically at runtime, especially in hosted environments.

## 5. Flutter Mobile App Module (Apk/)

### Purpose

The Flutter application provides a mobile-friendly client for the same overall system.

### Main entry point

- Apk/lib/main.dart

### Key structure

- Apk/lib/app/: app-level structure such as routing, theming, and app shell
- Apk/lib/features/: feature-based modules for business functionality
- Apk/lib/core/: common infrastructure and shared logic

### Architecture highlights

- Uses Flutter with Riverpod for state management
- The app is organized around app-level composition rather than a single huge screen file
- It likely serves as a companion client to the backend services

### Main responsibility

- Provide a mobile experience for interacting with the file-tracking system
- Use the same backend APIs where applicable

## 6. Reader Connector Monitor Module (reader-connector-monitor/)

### Purpose

This is a Windows desktop application used for monitoring RFID readers and connector health. It is separate from the web frontend and backend IIS deployment.

### Main entry point

- reader-connector-monitor/Program.cs
- reader-connector-monitor/MainForm.cs

### What it does

- Loads configuration from appsettings.json
- Validates database connection requirements
- Connects to the SQL-backed system
- Displays reader status in a Windows form UI
- Monitors reader connectivity and operational state
- Provides a live snapshot of reader health and read counts

### Important behavior

- It is not an IIS-hosted web app.
- It is designed to run on a Windows machine as a desktop service/monitoring UI.
- It expects a specific database name and server configuration.

## 7. Assets Module (assets/)

### Purpose

The assets folder contains static resources used by the web UI, especially styling and JavaScript helpers.

### Main contents

- assets/css/admin-theme.css: admin theme styling
- assets/js/admin-scripts.js: frontend-side scripts and UI behavior

### Importance

These are supporting assets that enhance the UI but are not the main application logic.

## 8. How the Modules Connect

The system works as an integrated platform:

1. The React frontend sends requests to the backend API.
2. The backend uses SQL Server as its source of truth.
3. RFID readers feed data through the connector/monitoring flow.
4. The monitor service observes reader state and reports status.
5. The Flutter app can act as an additional frontend for mobile access.

### Data flow summary

- User actions in web/mobile UI -> backend API -> SQL database
- RFID hardware events -> connector/monitor service -> backend/database
- Reports and dashboards -> backend queries -> frontend display

## 9. Deployment and Hosting Notes

### Backend deployment

The backend is intended to be hosted on IIS using ASP.NET Core hosting support.

Relevant deployment files:

- Backend/web.config
- Backend/publish-backend.config.json
- publish-iis-production.ps1
- Deploy-UI-To-IIS.bat

### Frontend deployment

The frontend is a static React build and can be hosted on IIS.

Relevant files:

- react-app/publish-iis-frontend.ps1
- react-app/publish-frontend.config.json
- react-app/public/web.config

### Desktop monitor deployment

The monitor component is a Windows desktop app and is deployed separately.

Relevant folder:

- reader-connector-monitor/publish/

## 10. What a New Developer Should Understand First

Before making changes, a new developer should understand these core ideas:

- The backend is the system’s central business logic and data layer.
- The React app is the main operational web interface.
- RFID reader monitoring is a separate but important integration path.
- Authentication and authorization are central to the system.
- SQL Server and environment configuration are critical to successful runtime behavior.

## 11. Suggested Working Order for New Contributors

1. Start with the backend startup flow in Backend/Program.cs.
2. Review the frontend route structure in react-app/src/routes/AppRoutes.jsx.
3. Understand the main page modules under react-app/src/pages/.
4. Review API usage patterns in react-app/src/services/.
5. Learn the Flutter architecture if mobile work is required.
6. Review the monitor app if RFID/reader integration work is needed.

## 12. Summary

This project is a multi-tier enterprise-style application with:

- a secure backend API
- a React-based business web interface
- a Flutter client app
- a Windows desktop monitor for device connectivity

The most important thing to remember is that the backend and database are the core of the system, while the frontend and mobile app are consumer layers built around that core.
