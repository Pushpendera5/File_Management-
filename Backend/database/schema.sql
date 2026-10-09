IF DB_ID(N'RfidFMSDb') IS NULL
BEGIN
    CREATE DATABASE [RfidFMSDb];
END
GO

USE [RfidFMSDb];
GO

IF OBJECT_ID(N'dbo.FileRecords', N'U') IS NULL
CREATE TABLE dbo.FileRecords (
    Id int IDENTITY(1,1) PRIMARY KEY,
    FileNumber nvarchar(60) NULL,
    ArmyNumber nvarchar(60) NULL,
    SrName nvarchar(160) NULL,
    RankName nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    CompactorCode nvarchar(80) NULL,
    RackCode nvarchar(80) NULL,
    ShelfCode nvarchar(80) NULL,
    RfidTagId nvarchar(160) NULL,
    EpcNumber nvarchar(160) NULL,
    Status nvarchar(60) NULL,
    TaggedBy nvarchar(120) NULL,
    TaggedOn datetime2 NULL,
    CreatedOn datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterDepartments', N'U') IS NULL
CREATE TABLE dbo.MasterDepartments (
    Id int IDENTITY(1,1) PRIMARY KEY,
    DepartmentCode nvarchar(80) NULL,
    DepartmentName nvarchar(160) NULL,
    DepartmentHead nvarchar(160) NULL,
    Status nvarchar(60) NULL,
    CreatedDate datetime2 NULL,
    CreatedBy nvarchar(120) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterLocations', N'U') IS NULL
CREATE TABLE dbo.MasterLocations (
    Id int IDENTITY(1,1) PRIMARY KEY,
    LocationCode nvarchar(80) NULL,
    LocationName nvarchar(160) NULL,
    Description nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    ReaderId nvarchar(80) NULL,
    Capacity int NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterCompactors', N'U') IS NULL
CREATE TABLE dbo.MasterCompactors (
    Id int IDENTITY(1,1) PRIMARY KEY,
    CompactorCode nvarchar(80) NULL,
    CompactorName nvarchar(160) NULL,
    Description nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    LocationCode nvarchar(80) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterRacks', N'U') IS NULL
CREATE TABLE dbo.MasterRacks (
    Id int IDENTITY(1,1) PRIMARY KEY,
    RackCode nvarchar(80) NULL,
    RackName nvarchar(160) NULL,
    Description nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    LocationCode nvarchar(80) NULL,
    CompactorCode nvarchar(80) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterShelves', N'U') IS NULL
CREATE TABLE dbo.MasterShelves (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ShelfCode nvarchar(80) NULL,
    ShelfName nvarchar(160) NULL,
    Description nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    LocationCode nvarchar(80) NULL,
    RackCode nvarchar(80) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterRanks', N'U') IS NULL
CREATE TABLE dbo.MasterRanks (
    Id int IDENTITY(1,1) PRIMARY KEY,
    RankCode nvarchar(80) NULL,
    RankName nvarchar(160) NULL,
    Description nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.MasterReaders', N'U') IS NULL
CREATE TABLE dbo.MasterReaders (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    ReaderName nvarchar(160) NULL,
    ReaderType nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    IpAddress nvarchar(80) NULL,
    MacAddress nvarchar(80) NULL,
    SerialNumber nvarchar(120) NULL,
    Status nvarchar(60) NULL,
    LastHeartbeatAt datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.CirculationHistory', N'U') IS NULL
CREATE TABLE dbo.CirculationHistory (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ArmyNumber nvarchar(60) NULL,
    FileNumber nvarchar(60) NULL,
    ActionType nvarchar(60) NULL,
    PersonArmyNumber nvarchar(60) NULL,
    PersonName nvarchar(160) NULL,
    RankName nvarchar(80) NULL,
    Department nvarchar(120) NULL,
    ContactNumber nvarchar(40) NULL,
    ExpectedReturnDate datetime2 NULL,
    TransactionDate datetime2 NULL,
    FromLocation nvarchar(80) NULL,
    ToLocation nvarchar(80) NULL,
    HandledBy nvarchar(160) NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.InventorySessions', N'U') IS NULL
CREATE TABLE dbo.InventorySessions (
    Id int IDENTITY(1,1) PRIMARY KEY,
    LocationCode nvarchar(80) NULL,
    ReaderId nvarchar(80) NULL,
    InventoryType nvarchar(80) NULL,
    Status nvarchar(60) NULL,
    StartedAt datetime2 NULL,
    StoppedAt datetime2 NULL,
    TagsRead int NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.InventoryAuditedFiles', N'U') IS NULL
CREATE TABLE dbo.InventoryAuditedFiles (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ArmyNumber nvarchar(60) NULL,
    FileNumber nvarchar(60) NULL,
    RfidTagId nvarchar(160) NULL,
    EpcNumber nvarchar(160) NULL,
    LocationCode nvarchar(80) NULL,
    ReaderId nvarchar(80) NULL,
    SignalStrength nvarchar(40) NULL,
    Status nvarchar(60) NULL,
    AuditDate datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.InventoryMissingFiles', N'U') IS NULL
CREATE TABLE dbo.InventoryMissingFiles (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ArmyNumber nvarchar(60) NULL,
    FileNumber nvarchar(60) NULL,
    RfidTagId nvarchar(160) NULL,
    EpcNumber nvarchar(160) NULL,
    LocationCode nvarchar(80) NULL,
    ReaderId nvarchar(80) NULL,
    SignalStrength nvarchar(40) NULL,
    Status nvarchar(60) NULL,
    AuditDate datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.InventoryMislocatedFiles', N'U') IS NULL
CREATE TABLE dbo.InventoryMislocatedFiles (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ArmyNumber nvarchar(60) NULL,
    FileNumber nvarchar(60) NULL,
    RfidTagId nvarchar(160) NULL,
    EpcNumber nvarchar(160) NULL,
    LocationCode nvarchar(80) NULL,
    ReaderId nvarchar(80) NULL,
    SignalStrength nvarchar(40) NULL,
    Status nvarchar(60) NULL,
    AuditDate datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    ExpectedLocation nvarchar(80) NULL,
    ActualLocation nvarchar(80) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidReaders', N'U') IS NULL
CREATE TABLE dbo.RfidReaders (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    ReaderName nvarchar(160) NULL,
    ReaderType nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    IpAddress nvarchar(80) NULL,
    MacAddress nvarchar(80) NULL,
    SerialNumber nvarchar(120) NULL,
    Status nvarchar(60) NULL,
    LastHeartbeatAt datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidDesktopReaderMappings', N'U') IS NULL
CREATE TABLE dbo.RfidDesktopReaderMappings (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    ReaderType nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    MappedBy nvarchar(160) NULL,
    MappedOn datetime2 NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidFixedReaderMappings', N'U') IS NULL
CREATE TABLE dbo.RfidFixedReaderMappings (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    ReaderType nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    MappedBy nvarchar(160) NULL,
    MappedOn datetime2 NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidHandheldReaderMappings', N'U') IS NULL
CREATE TABLE dbo.RfidHandheldReaderMappings (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    ReaderType nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    MappedBy nvarchar(160) NULL,
    MappedOn datetime2 NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidDeviceDiagnostics', N'U') IS NULL
CREATE TABLE dbo.RfidDeviceDiagnostics (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    DeviceName nvarchar(160) NULL,
    ReaderType nvarchar(80) NULL,
    Status nvarchar(60) NULL,
    CpuUsage nvarchar(40) NULL,
    Temperature nvarchar(40) NULL,
    BatteryLevel nvarchar(40) NULL,
    LastCheckedAt datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidCommunicationLogs', N'U') IS NULL
CREATE TABLE dbo.RfidCommunicationLogs (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    Direction nvarchar(40) NULL,
    Payload nvarchar(2000) NULL,
    Status nvarchar(60) NULL,
    EventDate datetime2 NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidReadEvents', N'U') IS NULL
CREATE TABLE dbo.RfidReadEvents (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    RfidTagId nvarchar(160) NULL,
    EpcNumber nvarchar(160) NULL,
    ArmyNumber nvarchar(60) NULL,
    SignalStrength nvarchar(40) NULL,
    ReadAt datetime2 NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RfidAlerts', N'U') IS NULL
CREATE TABLE dbo.RfidAlerts (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ReaderId nvarchar(80) NULL,
    Severity nvarchar(40) NULL,
    Message nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    EventDate datetime2 NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.FileRenewals', N'U') IS NULL
CREATE TABLE dbo.FileRenewals (
    Id int IDENTITY(1,1) PRIMARY KEY,
    FileNumber nvarchar(60) NULL,
    ArmyNumber nvarchar(60) NULL,
    RenewalDate datetime2 NULL,
    ApprovedBy nvarchar(160) NULL,
    RenewalCount int NULL,
    Reason nvarchar(200) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.FileDestructions', N'U') IS NULL
CREATE TABLE dbo.FileDestructions (
    Id int IDENTITY(1,1) PRIMARY KEY,
    FileNumber nvarchar(60) NULL,
    ArmyNumber nvarchar(60) NULL,
    RfidTagId nvarchar(160) NULL,
    DestructionDate datetime2 NULL,
    ApprovedBy nvarchar(160) NULL,
    Reason nvarchar(200) NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.UnauthorizedMovementLog', N'U') IS NULL
CREATE TABLE dbo.UnauthorizedMovementLog (
    Id int IDENTITY(1,1) PRIMARY KEY,
    FileNumber nvarchar(60) NULL,
    ArmyNumber nvarchar(60) NULL,
    RfidTagId nvarchar(160) NULL,
    ReaderId nvarchar(80) NULL,
    LocationCode nvarchar(80) NULL,
    EventDate datetime2 NULL,
    Status nvarchar(60) NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.AlarmEvents', N'U') IS NULL
CREATE TABLE dbo.AlarmEvents (
    Id int IDENTITY(1,1) PRIMARY KEY,
    EventCode nvarchar(80) NULL,
    Severity nvarchar(40) NULL,
    ReaderId nvarchar(80) NULL,
    Message nvarchar(1000) NULL,
    Status nvarchar(60) NULL,
    EventDate datetime2 NULL,
    AcknowledgedBy nvarchar(160) NULL,
    AcknowledgedAt datetime2 NULL,
    Remarks nvarchar(1000) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
CREATE TABLE dbo.Users (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ArmyNumber nvarchar(60) NULL,
    Username nvarchar(80) NULL,
    PasswordHash nvarchar(500) NULL,
    EmployeeName nvarchar(160) NULL,
    Email nvarchar(160) NULL,
    Department nvarchar(120) NULL,
    Designation nvarchar(120) NULL,
    ContactNumber nvarchar(40) NULL,
    UserType nvarchar(80) NULL,
    Status nvarchar(60) NULL,
    RegisteredAt datetime2 NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.RolePermissions', N'U') IS NULL
CREATE TABLE dbo.RolePermissions (
    Id int IDENTITY(1,1) PRIMARY KEY,
    RoleName nvarchar(120) NULL,
    ModuleName nvarchar(160) NULL,
    CanView bit NOT NULL DEFAULT 0,
    CanCreate bit NOT NULL DEFAULT 0,
    CanUpdate bit NOT NULL DEFAULT 0,
    CanDelete bit NOT NULL DEFAULT 0,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.ApplicationSettings', N'U') IS NULL
CREATE TABLE dbo.ApplicationSettings (
    Id int IDENTITY(1,1) PRIMARY KEY,
    SettingKey nvarchar(120) NULL,
    SettingValue nvarchar(2000) NULL,
    Description nvarchar(500) NULL,
    Status nvarchar(60) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.SystemConfiguration', N'U') IS NULL
CREATE TABLE dbo.SystemConfiguration (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ConfigKey nvarchar(120) NULL,
    ConfigValue nvarchar(2000) NULL,
    Description nvarchar(500) NULL,
    Status nvarchar(60) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.DashboardImages', N'U') IS NULL
CREATE TABLE dbo.DashboardImages (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ImageName nvarchar(160) NULL,
    ImageUrl nvarchar(1000) NULL,
    Caption nvarchar(500) NULL,
    Status nvarchar(60) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO

IF OBJECT_ID(N'dbo.Modules', N'U') IS NULL
CREATE TABLE dbo.Modules (
    Id int IDENTITY(1,1) PRIMARY KEY,
    ModuleName nvarchar(160) NULL,
    SubModuleName nvarchar(160) NULL,
    RoutePath nvarchar(300) NULL,
    Status nvarchar(60) NULL,
    CreatedAt datetime2 NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt datetime2 NULL
);
GO
