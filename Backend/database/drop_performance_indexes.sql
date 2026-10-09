-- ============================================================================
-- Complete SQL Server Script to DROP / REMOVE All Performance Indexes
-- Project: RFID File Management System (RfidFMSDb)
-- ============================================================================

USE [RfidFMSDb];
GO

-- 0. Drop RfidReadIngress Index
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadIngress_Status' AND object_id = OBJECT_ID('dbo.RfidReadIngress'))
BEGIN
    DROP INDEX [IX_RfidReadIngress_Status] ON [dbo].[RfidReadIngress];
    PRINT 'Dropped IX_RfidReadIngress_Status';
END
GO

-- 1. Drop UserActivityLogs Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserActivityLogs_OccurredAt' AND object_id = OBJECT_ID('dbo.UserActivityLogs'))
BEGIN
    DROP INDEX [IX_UserActivityLogs_OccurredAt] ON [dbo].[UserActivityLogs];
    PRINT 'Dropped IX_UserActivityLogs_OccurredAt';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserActivityLogs_Username' AND object_id = OBJECT_ID('dbo.UserActivityLogs'))
BEGIN
    DROP INDEX [IX_UserActivityLogs_Username] ON [dbo].[UserActivityLogs];
    PRINT 'Dropped IX_UserActivityLogs_Username';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UserActivityLogs_HttpMethod' AND object_id = OBJECT_ID('dbo.UserActivityLogs'))
BEGIN
    DROP INDEX [IX_UserActivityLogs_HttpMethod] ON [dbo].[UserActivityLogs];
    PRINT 'Dropped IX_UserActivityLogs_HttpMethod';
END
GO

-- 2. Drop FileRecords Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_Status' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_Status] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_Status';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_ArmyNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_ArmyNumber] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_ArmyNumber';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_FileNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_FileNumber] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_FileNumber';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_EpcNumber' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_EpcNumber] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_EpcNumber';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_RfidTagId' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_RfidTagId] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_RfidTagId';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_FileRecords_LocationCode' AND object_id = OBJECT_ID('dbo.FileRecords'))
BEGIN
    DROP INDEX [IX_FileRecords_LocationCode] ON [dbo].[FileRecords];
    PRINT 'Dropped IX_FileRecords_LocationCode';
END
GO

-- 3. Drop CirculationHistory Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_TransactionDate' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
BEGIN
    DROP INDEX [IX_CirculationHistory_TransactionDate] ON [dbo].[CirculationHistory];
    PRINT 'Dropped IX_CirculationHistory_TransactionDate';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_ArmyNumber' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
BEGIN
    DROP INDEX [IX_CirculationHistory_ArmyNumber] ON [dbo].[CirculationHistory];
    PRINT 'Dropped IX_CirculationHistory_ArmyNumber';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_CirculationHistory_ActionType' AND object_id = OBJECT_ID('dbo.CirculationHistory'))
BEGIN
    DROP INDEX [IX_CirculationHistory_ActionType] ON [dbo].[CirculationHistory];
    PRINT 'Dropped IX_CirculationHistory_ActionType';
END
GO

-- 4. Drop RfidReadEvents & Movements Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_ReadAt' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
BEGIN
    DROP INDEX [IX_RfidReadEvents_ReadAt] ON [dbo].[RfidReadEvents];
    PRINT 'Dropped IX_RfidReadEvents_ReadAt';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_EpcNumber' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
BEGIN
    DROP INDEX [IX_RfidReadEvents_EpcNumber] ON [dbo].[RfidReadEvents];
    PRINT 'Dropped IX_RfidReadEvents_EpcNumber';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidReadEvents_ReaderId' AND object_id = OBJECT_ID('dbo.RfidReadEvents'))
BEGIN
    DROP INDEX [IX_RfidReadEvents_ReaderId] ON [dbo].[RfidReadEvents];
    PRINT 'Dropped IX_RfidReadEvents_ReaderId';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidFileMovements_EPC' AND object_id = OBJECT_ID('dbo.RfidFileMovements'))
BEGIN
    DROP INDEX [IX_RfidFileMovements_EPC] ON [dbo].[RfidFileMovements];
    PRINT 'Dropped IX_RfidFileMovements_EPC';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RfidFileMovements_LastReadDateTime' AND object_id = OBJECT_ID('dbo.RfidFileMovements'))
BEGIN
    DROP INDEX [IX_RfidFileMovements_LastReadDateTime] ON [dbo].[RfidFileMovements];
    PRINT 'Dropped IX_RfidFileMovements_LastReadDateTime';
END
GO

-- 5. Drop RolePermissions, UnauthorizedMovementLog, Users Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_RolePermissions_RoleName' AND object_id = OBJECT_ID('dbo.RolePermissions'))
BEGIN
    DROP INDEX [IX_RolePermissions_RoleName] ON [dbo].[RolePermissions];
    PRINT 'Dropped IX_RolePermissions_RoleName';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_UnauthorizedMovementLog_Status' AND object_id = OBJECT_ID('dbo.UnauthorizedMovementLog'))
BEGIN
    DROP INDEX [IX_UnauthorizedMovementLog_Status] ON [dbo].[UnauthorizedMovementLog];
    PRINT 'Dropped IX_UnauthorizedMovementLog_Status';
END
GO

IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_Users_Username' AND object_id = OBJECT_ID('dbo.Users'))
BEGIN
    DROP INDEX [IX_Users_Username] ON [dbo].[Users];
    PRINT 'Dropped IX_Users_Username';
END
GO

-- 6. Drop Master Tables Indexes
IF EXISTS (SELECT * FROM sys.indexes WHERE name = 'IX_MasterLocations_LocationCode' AND object_id = OBJECT_ID('dbo.MasterLocations'))
BEGIN
    DROP INDEX [IX_MasterLocations_LocationCode] ON [dbo].[MasterLocations];
    PRINT 'Dropped IX_MasterLocations_LocationCode';
END
GO

PRINT 'All performance indexes dropped successfully!';
GO
