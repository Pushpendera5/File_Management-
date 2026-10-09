# Army RFID File Management Handheld APK - Master Implementation Specification

> **Purpose:** This document is the master implementation prompt for
> Antigravity/Codex.
>
> **Critical Rule:** Preserve the existing Flutter UI exactly as-is.
> Replace only the backend logic and architecture.

------------------------------------------------------------------------

# 1. Primary Objective

Build an enterprise-grade Flutter handheld RFID application capable of
handling:

-   500,000 synced records
-   50,000 records per location
-   Offline inventory
-   Industrial RFID scanning
-   Fast SQLite lookup
-   Excel export
-   High performance
-   Minimal memory usage

The UI is already completed and must not be modified.

------------------------------------------------------------------------

# 2. Existing UI (DO NOT MODIFY)

Keep every existing:

-   Screen
-   Layout
-   Theme
-   Colors
-   Typography
-   Navigation
-   Card Design
-   Button Position
-   Icons

Only backend logic must change.

------------------------------------------------------------------------

# 3. Login

POST `/api/auth/login`

After successful login:

-   Save token securely.
-   Navigate to Dashboard.

------------------------------------------------------------------------

# 4. Dashboard

Cards:

1.  Inventory
2.  Asset Found
3.  Data Scan
4.  Reports

Header:

-   Logout
-   Sync

------------------------------------------------------------------------

# 5. Sync Architecture

Sync downloads:

GET `/api/files?take=500000`

Store directly into SQLite.

Do NOT keep the downloaded records in memory.

Use:

-   Batch insert
-   SQL Transactions
-   Prepared statements

After sync:

The entire application must work offline.

Internet is only required for:

-   Login
-   Sync

Everything else must use SQLite.

Future-ready requirement:

Support incremental sync using LastUpdated or Version if backend adds
it.

------------------------------------------------------------------------

# 6. SQLite

Fields:

-   ArmyNumber
-   EPC
-   SRName
-   Location
-   Status
-   LastUpdated

Indexes:

-   EPC
-   ArmyNumber
-   Location

Never perform full table scans.

------------------------------------------------------------------------

# 7. Inventory

Workflow

Location

↓

Read selected location only from SQLite

↓

Create HashMap

Key:

EPC

Value:

ArmyNumber SRName Location

↓

Display first 10 rows

↓

Lazy loading while scrolling

↓

Trigger starts RFID

Use handheld SDK from:

uhf-uart-demo

Every scanned EPC:

If EPC belongs to selected location:

Move to Verified.

If EPC belongs to another location:

Move to Mislocated.

Expected but never scanned:

Show in Missed.

Counters:

-   Expected
-   Verified
-   Missing
-   Mislocated
-   Inventory %

Support Excel export for every table.

------------------------------------------------------------------------

# 8. Asset Found

Input:

Army Number

↓

SQLite

↓

Target EPC

↓

Lock Target EPC

↓

Start Locate Mode

Compare every scanned EPC.

If Target EPC detected:

Show FILE FOUND.

Use RSSI.

RSSI controls:

-   Beep
-   Vibration
-   Progress
-   Signal meter

If SDK provides native Locate Tag feature, always use it.

Otherwise implement RSSI-based locate mode.

------------------------------------------------------------------------

# 9. Data Scan

Trigger starts scanning.

Every EPC:

SQLite lookup.

Show:

-   Army Number
-   SR Name
-   Location
-   Status

Continuous scanning.

Ignore duplicates.

Export Excel.

------------------------------------------------------------------------

# 10. Reports

Log every activity locally.

Filters:

-   Today
-   Yesterday
-   Last 7 Days
-   Last 30 Days
-   Custom Date

Smart Search:

-   Army Number
-   SR Name
-   Location
-   Status

Export Excel.

------------------------------------------------------------------------

# 11. RFID Performance

Never call setState() for every RFID read.

Process in background isolate.

Batch UI updates every 200ms.

Use:

-   HashMap
-   HashSet

Never use List.contains().

Ignore duplicate EPCs.

------------------------------------------------------------------------

# 12. Memory Rules

Never load 500000 records into RAM.

Load only selected location.

Release memory after module completion.

Use pagination.

------------------------------------------------------------------------

# 13. Excel

Generate professional Excel:

-   Auto width
-   Correct headers
-   Date & Time
-   Inventory summary

------------------------------------------------------------------------

# 14. Error Handling

Handle:

-   RFID errors
-   SQLite errors
-   Network errors
-   SDK errors
-   Storage errors

Never crash.

------------------------------------------------------------------------

# 15. Clean Architecture

Use:

-   Repository Pattern
-   Dependency Injection
-   Services
-   Null Safety
-   Logging
-   Reusable components

Avoid:

-   Nested loops
-   Blocking UI
-   Duplicate code
-   Memory leaks

------------------------------------------------------------------------

# 16. Final Acceptance Criteria

The application must:

-   Preserve existing UI
-   Support 500000 synced records
-   Support 50000 records per location
-   Work fully offline after sync
-   Inventory without API
-   Asset Locate using RSSI
-   Data Scan from SQLite
-   Reports from SQLite
-   High-speed RFID processing
-   Smooth scrolling
-   Zero noticeable lag
-   Maximum practical RFID detection accuracy supported by the hardware
    SDK and RF environment

This document is the authoritative implementation specification.
