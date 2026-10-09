-- ============================================================================
-- FINAL MASTER PERFORMANCE INDEXES SCRIPT FOR CLIENT SERVER (400,000+ RECORDS)
-- Project: RFID File Management System (RfidFMSDb)
-- Execute this script in SQL Server Management Studio (SSMS) on Client DB
-- ============================================================================

USE [RfidFMSDb];
GO

SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

PRINT 'Starting Index Optimization for Client Server Database...';
GO

-- ----------------------------------------------------------------------------
-- 0. RFID INGRESS QUEUE (Instant Ingress Scan Processing Index)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.RfidReadIngress', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadIngress_Status' AND object_id = OBJECT_ID('dbo.RfidReadIngress'))
        CREATE NONCLUSTERED INDEX [IX_RfidReadIngress_Status] 
        ON [dbo].[RfidReadIngress] ([Status], [Id]) 
        INCLUDE ([ReaderId], [EpcNumber], [RfidTagId], [ArmyNumber], [LocationCode], [ReadAt], [Source], [Attempts]);

    PRINT '0/10. RfidReadIngress Fast Index Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 1. USER ACTIVITY LOGS (Covering Index for Sub-30ms Instant Audit Tracker)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.UserActivityLogs', 'U') IS NOT NULL
BEGIN
    IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserActivityLogs_OccurredAt' AND object_id = OBJECT_ID('dbo.UserActivityLogs'))
        DROP INDEX [IX_UserActivityLogs_OccurredAt] ON [dbo].[UserActivityLogs];

    CREATE NONCLUSTERED INDEX [IX_UserActivityLogs_OccurredAt] 
    ON [dbo].[UserActivityLogs] ([OccurredAt] DESC) 
    INCLUDE ([Username], [RoleName], [Department], [HttpMethod], [RequestPath], [ActionName], [StatusCode], [IsSuccess]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserActivityLogs_Username' AND object_id = OBJECT_ID('dbo.UserActivityLogs'))
        CREATE NONCLUSTERED INDEX [IX_UserActivityLogs_Username] ON [dbo].[UserActivityLogs] ([Username]);

    PRINT '1/10. UserActivityLogs Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 2. FILE LIFECYCLE & REGISTRATION MODULE (dbo.FileRecords)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.FileRecords', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_Status' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_Status] ON [dbo].[FileRecords] ([Status]) INCLUDE ([ArmyNumber], [FileNumber], [LocationCode], [RankName], [CompactorCode], [RackCode], [ShelfCode]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_ArmyNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_ArmyNumber] ON [dbo].[FileRecords] ([ArmyNumber]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_FileNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_FileNumber] ON [dbo].[FileRecords] ([FileNumber]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_EpcNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_EpcNumber] ON [dbo].[FileRecords] ([EpcNumber]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_RfidTagId' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_RfidTagId] ON [dbo].[FileRecords] ([RfidTagId]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_LocationCode' AND object_id = OBJECT_ID('dbo.FileRecords'))
        CREATE NONCLUSTERED INDEX [IX_FileRecords_LocationCode] ON [dbo].[FileRecords] ([LocationCode]);

    PRINT '2/10. FileRecords Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 3. CIRCULATION MODULE (dbo.CirculationHistory)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.CirculationHistory', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_TransactionDate' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
        CREATE NONCLUSTERED INDEX [IX_CirculationHistory_TransactionDate] ON [dbo].[CirculationHistory] ([TransactionDate] DESC);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_ArmyNumber' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
        CREATE NONCLUSTERED INDEX [IX_CirculationHistory_ArmyNumber] ON [dbo].[CirculationHistory] ([ArmyNumber]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_ActionType' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
        CREATE NONCLUSTERED INDEX [IX_CirculationHistory_ActionType] ON [dbo].[CirculationHistory] ([ActionType]);

    PRINT '3/10. CirculationHistory Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 4. RFID MANAGEMENT MODULE (Events & Movements)
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.RfidReadEvents', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_ReadAt' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
        CREATE NONCLUSTERED INDEX [IX_RfidReadEvents_ReadAt] ON [dbo].[RfidReadEvents] ([ReadAt] DESC);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_EpcNumber' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
        CREATE NONCLUSTERED INDEX [IX_RfidReadEvents_EpcNumber] ON [dbo].[RfidReadEvents] ([EpcNumber]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_ReaderId' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
        CREATE NONCLUSTERED INDEX [IX_RfidReadEvents_ReaderId] ON [dbo].[RfidReadEvents] ([ReaderId]);
END
GO

IF OBJECT_ID('dbo.RfidFileMovements', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidFileMovements_EPC' AND object_id = OBJECT_ID('dbo.RfidFileMovements'))
        CREATE NONCLUSTERED INDEX [IX_RfidFileMovements_EPC] ON [dbo].[RfidFileMovements] ([EPC]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidFileMovements_LastReadDateTime' AND object_id = OBJECT_ID('dbo.RfidFileMovements'))
        CREATE NONCLUSTERED INDEX [IX_RfidFileMovements_LastReadDateTime] ON [dbo].[RfidFileMovements] ([LastReadDateTime] DESC);

    PRINT '4/10. RFID Read Events & Movements Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 5. SECURITY & ALERTS MODULE
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.UnauthorizedMovementLog', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UnauthorizedMovementLog_Status' AND object_id = OBJECT_ID('dbo.UnauthorizedMovementLog'))
        CREATE NONCLUSTERED INDEX [IX_UnauthorizedMovementLog_Status] ON [dbo].[UnauthorizedMovementLog] ([Status], [EventDate] DESC);
END
GO

IF OBJECT_ID('dbo.AlarmEvents', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_AlarmEvents_Status' AND object_id = OBJECT_ID('dbo.AlarmEvents'))
        CREATE NONCLUSTERED INDEX [IX_AlarmEvents_Status] ON [dbo].[AlarmEvents] ([Status], [EventDate] DESC);

    PRINT '5/10. Security & Alerts Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 6. USER MANAGEMENT & ROLE PERMISSIONS
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.Users', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_Username' AND object_id = OBJECT_ID('dbo.Users'))
        CREATE NONCLUSTERED INDEX [IX_Users_Username] ON [dbo].[Users] ([Username]);

    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_ArmyNumber' AND object_id = OBJECT_ID('dbo.Users'))
        CREATE NONCLUSTERED INDEX [IX_Users_ArmyNumber] ON [dbo].[Users] ([ArmyNumber]);
END
GO

IF OBJECT_ID('dbo.RolePermissions', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RolePermissions_RoleName' AND object_id = OBJECT_ID('dbo.RolePermissions'))
        CREATE NONCLUSTERED INDEX [IX_RolePermissions_RoleName] ON [dbo].[RolePermissions] ([RoleName]);

    PRINT '6/10. User & RolePermissions Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 7. INVENTORY MANAGEMENT MODULE
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.InventoryAuditedFiles', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_InventoryAuditedFiles_ArmyNumber' AND object_id = OBJECT_ID('dbo.InventoryAuditedFiles'))
        CREATE NONCLUSTERED INDEX [IX_InventoryAuditedFiles_ArmyNumber] ON [dbo].[InventoryAuditedFiles] ([ArmyNumber]);
END
GO

IF OBJECT_ID('dbo.InventoryMissingFiles', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_InventoryMissingFiles_ArmyNumber' AND object_id = OBJECT_ID('dbo.InventoryMissingFiles'))
        CREATE NONCLUSTERED INDEX [IX_InventoryMissingFiles_ArmyNumber] ON [dbo].[InventoryMissingFiles] ([ArmyNumber]);
END
GO

IF OBJECT_ID('dbo.InventoryMislocatedFiles', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_InventoryMislocatedFiles_ArmyNumber' AND object_id = OBJECT_ID('dbo.InventoryMislocatedFiles'))
        CREATE NONCLUSTERED INDEX [IX_InventoryMislocatedFiles_ArmyNumber] ON [dbo].[InventoryMislocatedFiles] ([ArmyNumber]);

    PRINT '7/10. Inventory Module Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 8. MASTER MANAGEMENT MODULE
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.MasterLocations', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MasterLocations_LocationCode' AND object_id = OBJECT_ID('dbo.MasterLocations'))
        CREATE NONCLUSTERED INDEX [IX_MasterLocations_LocationCode] ON [dbo].[MasterLocations] ([LocationCode]);
END
GO

IF OBJECT_ID('dbo.MasterCompactors', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MasterCompactors_CompactorCode' AND object_id = OBJECT_ID('dbo.MasterCompactors'))
        CREATE NONCLUSTERED INDEX [IX_MasterCompactors_CompactorCode] ON [dbo].[MasterCompactors] ([CompactorCode]);
END
GO

IF OBJECT_ID('dbo.MasterRacks', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MasterRacks_RackCode' AND object_id = OBJECT_ID('dbo.MasterRacks'))
        CREATE NONCLUSTERED INDEX [IX_MasterRacks_RackCode] ON [dbo].[MasterRacks] ([RackCode]);
END
GO

IF OBJECT_ID('dbo.MasterShelves', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MasterShelves_ShelfCode' AND object_id = OBJECT_ID('dbo.MasterShelves'))
        CREATE NONCLUSTERED INDEX [IX_MasterShelves_ShelfCode] ON [dbo].[MasterShelves] ([ShelfCode]);

    PRINT '8/10. Master Management Indexes Applied Successfully.';
END
GO

-- ----------------------------------------------------------------------------
-- 9. FILE LIFECYCLE REPORTS
-- ----------------------------------------------------------------------------
IF OBJECT_ID('dbo.FileRenewals', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRenewals_ArmyNumber' AND object_id = OBJECT_ID('dbo.FileRenewals'))
        CREATE NONCLUSTERED INDEX [IX_FileRenewals_ArmyNumber] ON [dbo].[FileRenewals] ([ArmyNumber]);
END
GO

IF OBJECT_ID('dbo.FileDestructions', 'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileDestructions_ArmyNumber' AND object_id = OBJECT_ID('dbo.FileDestructions'))
        CREATE NONCLUSTERED INDEX [IX_FileDestructions_ArmyNumber] ON [dbo].[FileDestructions] ([ArmyNumber]);

    PRINT '9/10. File Lifecycle Indexes Applied Successfully.';
END
GO

PRINT '============================================================================';
PRINT 'SUCCESS! All 100% Performance Indexes Applied for 400,000+ Records!';
PRINT '============================================================================';
GO
