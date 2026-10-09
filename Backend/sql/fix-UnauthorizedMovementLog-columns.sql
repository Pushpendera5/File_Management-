-- Run on PRODUCTION MSSQL (RfidFMSDb) if web broke after today's Security publish.
-- Safe: only adds missing columns.

USE [RfidFMSDb];
GO

IF OBJECT_ID(N'dbo.UnauthorizedMovementLog', N'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.UnauthorizedMovementLog', 'EpcNumber') IS NULL
        ALTER TABLE [dbo].[UnauthorizedMovementLog] ADD [EpcNumber] nvarchar(160) NULL;

    IF COL_LENGTH('dbo.UnauthorizedMovementLog', 'Direction') IS NULL
        ALTER TABLE [dbo].[UnauthorizedMovementLog] ADD [Direction] nvarchar(40) NULL;

    IF COL_LENGTH('dbo.UnauthorizedMovementLog', 'MovementType') IS NULL
        ALTER TABLE [dbo].[UnauthorizedMovementLog] ADD [MovementType] nvarchar(60) NULL;
END
GO

PRINT 'UnauthorizedMovementLog columns checked/added.';
GO
