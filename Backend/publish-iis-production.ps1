param(
    [string]$ProjectPath = ".\backaedn.csproj",
    [string]$PublishProfile = "IIS-Production",
    [string]$Configuration = "Release",
    [string]$Runtime = "win-x64",
    [string]$PublishOutput = ".\publish\api-single",
    [string]$IisPhysicalPath,
    [string]$ConfigFile = ".\publish-backend.config.json",
    [switch]$DeployToIIS,
    [switch]$NoBuild
)

$ErrorActionPreference = 'Stop'

function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Cyan
}

function Write-Ok {
    param([string]$Message)
    Write-Host "[OK] $Message" -ForegroundColor Green
}

function Write-Warn {
    param([string]$Message)
    Write-Host "[WARN] $Message" -ForegroundColor Yellow
}

function Invoke-DotNet {
    param(
        [Parameter(Mandatory = $true)]
        [string[]]$Arguments,
        [Parameter(Mandatory = $true)]
        [string]$FailureMessage
    )

    & dotnet @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "$FailureMessage (exit code $LASTEXITCODE)"
    }
}

if (-not (Test-Path $ProjectPath)) {
    throw "Project file not found: $ProjectPath"
}

$config = $null
if (Test-Path $ConfigFile) {
    $config = Get-Content $ConfigFile -Raw | ConvertFrom-Json
    Write-Info "Loaded config from $ConfigFile"
}

if ($PublishProfile -eq "IIS-Production" -and $config -and $config.publishProfile) {
    $PublishProfile = [string]$config.publishProfile
}

if ($Configuration -eq "Release" -and $config -and $config.configuration) {
    $Configuration = [string]$config.configuration
}

if ($Runtime -eq "win-x64" -and $config -and $config.runtime) {
    $Runtime = [string]$config.runtime
}

if ($PublishOutput -eq ".\publish\api-single" -and $config -and $config.publishOutput) {
    $PublishOutput = [string]$config.publishOutput
}

if ([string]::IsNullOrWhiteSpace($IisPhysicalPath) -and $config -and $config.iisPhysicalPath) {
    $IisPhysicalPath = [string]$config.iisPhysicalPath
}

$projectFullPath = (Resolve-Path $ProjectPath).Path
$projectDir = Split-Path -Parent $projectFullPath
$publishOutputFull = [System.IO.Path]::GetFullPath((Join-Path $projectDir $PublishOutput))

Write-Info "Project: $projectFullPath"
Write-Info "Publish output: $publishOutputFull"

if ([string]::IsNullOrWhiteSpace($env:Jwt__Secret)) {
    Write-Warn "Environment variable Jwt__Secret is not set. API will fail to start in Production until you set it in IIS (Application Settings / environment variable)."
}

if (-not $NoBuild) {
    Write-Info "Restoring packages..."
    Invoke-DotNet -Arguments @("restore", $projectFullPath, "-r", $Runtime) -FailureMessage "dotnet restore failed"
}

$publishNoRestoreArg = @()
if (-not $NoBuild) {
    $publishNoRestoreArg += "--no-restore"
}

Write-Info "Publishing with profile '$PublishProfile'..."
$publishArgs = @(
    "publish",
    $projectFullPath,
    "-c", $Configuration,
    "-r", $Runtime,
    "-p:PublishProfile=$PublishProfile",
    "-p:EnvironmentName=Production",
    "-p:AspNetCoreHostingModel=InProcess",
    "-o", $publishOutputFull
)
$publishArgs = @($publishArgs + $publishNoRestoreArg)
Invoke-DotNet -Arguments $publishArgs -FailureMessage "dotnet publish failed"

# Preserve appsettings files for IIS configuration fallback
# Get-ChildItem -Path $publishOutputFull -Filter "appsettings*.json" -File -ErrorAction SilentlyContinue |
#     Remove-Item -Force -ErrorAction SilentlyContinue

Write-Ok "Publish completed."

if ($DeployToIIS) {
    if ([string]::IsNullOrWhiteSpace($IisPhysicalPath)) {
        throw "When using -DeployToIIS, provide -IisPhysicalPath."
    }

    if (-not (Test-Path $IisPhysicalPath)) {
        Write-Info "Creating IIS physical path: $IisPhysicalPath"
        New-Item -ItemType Directory -Path $IisPhysicalPath -Force | Out-Null
    }

    $iisFullPath = (Resolve-Path $IisPhysicalPath).Path
    $offlineFile = Join-Path $iisFullPath "app_offline.htm"

    Write-Info "Putting app offline..."
    "<html><body><h3>Deployment in progress...</h3></body></html>" | Set-Content -Path $offlineFile -Encoding UTF8

    Write-Info "Copying published files to IIS path..."
    robocopy $publishOutputFull $iisFullPath /MIR /R:2 /W:2 /NFL /NDL /NP /NJH /NJS | Out-Null

    if (Test-Path $offlineFile) {
        Remove-Item $offlineFile -Force
    }

    Write-Ok "Deployment copied to IIS physical path: $iisFullPath"
}

Write-Host ""
Write-Ok "Done."
Write-Host "Next IIS steps:" -ForegroundColor White
Write-Host "1. Install ASP.NET Core Hosting Bundle on server." -ForegroundColor White
Write-Host "2. Create IIS site/app pool (No Managed Code)." -ForegroundColor White
Write-Host "3. Set environment variable Jwt__Secret in IIS for this site." -ForegroundColor White
Write-Host "4. Point site physical path to published folder." -ForegroundColor White