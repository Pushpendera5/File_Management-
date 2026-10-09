param(
    [string]$AppDir = ".",
    [string]$Configuration = "production",
    [string]$ApiBaseUrl,
    [string]$PublishOutput = ".\\publish\\ui-single",
    [string]$IisPhysicalPath,
    [string]$ConfigFile = ".\\publish-frontend.config.json",
    [switch]$DeployToIIS,
    [switch]$SkipNpmInstall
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

function Write-RuntimeConfig {
    param(
        [string]$TargetDir,
        [string]$BackendUrl
    )

    $runtimeConfigPath = Join-Path $TargetDir "runtime-config.js"
    if ([string]::IsNullOrWhiteSpace($BackendUrl)) {
        $content = @(
            'window.__APP_CONFIG__ = {',
            '  apiBaseUrl: `${window.location.protocol}//${window.location.hostname}:81`',
            '};'
        ) -join "`r`n"
    } else {
        $content = @(
            "window.__APP_CONFIG__ = {",
            "  apiBaseUrl: `"$BackendUrl`"",
            "};"
        ) -join "`r`n"
    }

    Set-Content -Path $runtimeConfigPath -Value $content -Encoding UTF8
    if ([string]::IsNullOrWhiteSpace($BackendUrl)) {
        Write-Info "Updated runtime-config.js with dynamic local API URL (:81)."
    } else {
        Write-Info "Updated runtime-config.js with backend URL: $BackendUrl"
    }
}

$appFullPath = (Resolve-Path $AppDir).Path
Set-Location $appFullPath

$config = $null
if (Test-Path $ConfigFile) {
    $config = Get-Content $ConfigFile -Raw | ConvertFrom-Json
    Write-Info "Loaded config from $ConfigFile"
}

if ([string]::IsNullOrWhiteSpace($ApiBaseUrl) -and $config -and $config.apiBaseUrl) {
    $ApiBaseUrl = [string]$config.apiBaseUrl
}

if ($PublishOutput -eq ".\\publish\\ui-single" -and $config -and $config.publishOutput) {
    $PublishOutput = [string]$config.publishOutput
}

if ([string]::IsNullOrWhiteSpace($IisPhysicalPath) -and $config -and $config.iisPhysicalPath) {
    $IisPhysicalPath = [string]$config.iisPhysicalPath
}

if (-not (Test-Path ".\\package.json")) {
    throw "package.json not found in $appFullPath"
}

if ([string]::IsNullOrWhiteSpace($ApiBaseUrl)) {
    Write-Info "ApiBaseUrl not found in args/config; using existing VITE_API_BASE_URL env var (if set)."
} else {
    $env:VITE_API_BASE_URL = $ApiBaseUrl
    Write-Info "Using VITE_API_BASE_URL=$ApiBaseUrl"
}

if (-not $SkipNpmInstall) {
    Write-Info "Installing npm dependencies..."
    npm install
}

Write-Info "Building frontend..."
npm run build

$distPath = Join-Path $appFullPath "dist"
if (-not (Test-Path $distPath)) {
    throw "Build output not found at $distPath"
}

$publishOutputFull = [System.IO.Path]::GetFullPath((Join-Path $appFullPath $PublishOutput))
if (-not (Test-Path $publishOutputFull)) {
    New-Item -Path $publishOutputFull -ItemType Directory -Force | Out-Null
}

Write-Info "Preparing publish folder: $publishOutputFull"
robocopy $distPath $publishOutputFull /MIR /R:2 /W:2 /NFL /NDL /NP /NJH /NJS | Out-Null
Write-RuntimeConfig -TargetDir $publishOutputFull -BackendUrl $ApiBaseUrl
Write-Ok "Frontend publish ready at: $publishOutputFull"

if ($DeployToIIS) {
    if ([string]::IsNullOrWhiteSpace($IisPhysicalPath)) {
        throw "When using -DeployToIIS, provide -IisPhysicalPath."
    }

    if (-not (Test-Path $IisPhysicalPath)) {
        New-Item -Path $IisPhysicalPath -ItemType Directory -Force | Out-Null
    }

    $iisFullPath = (Resolve-Path $IisPhysicalPath).Path
    $offlineFile = Join-Path $iisFullPath "app_offline.htm"
    "<html><body><h3>Frontend deployment in progress...</h3></body></html>" | Set-Content -Path $offlineFile -Encoding UTF8

    Write-Info "Copying frontend publish to IIS physical path..."
    robocopy $publishOutputFull $iisFullPath /MIR /R:2 /W:2 /NFL /NDL /NP /NJH /NJS | Out-Null
    Write-RuntimeConfig -TargetDir $iisFullPath -BackendUrl $ApiBaseUrl

    if (Test-Path $offlineFile) {
        Remove-Item $offlineFile -Force
    }

    Write-Ok "Frontend deployed to IIS path: $iisFullPath"
}

Write-Host ""
Write-Host "Done. Frontend IIS publish completed." -ForegroundColor White
