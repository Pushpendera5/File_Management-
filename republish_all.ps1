Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " 1. PUBLISHING BACKEND (.NET) TO ALL PUBLISH FOLDERS... " -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Cyan

Set-Location -Path "c:\Users\hp\Desktop\File_Management\Backend"
dotnet publish -c Release -o publish

$backendPublish = "c:\Users\hp\Desktop\File_Management\Backend\publish"
$apiSingle = "c:\Users\hp\Desktop\File_Management\Backend\publish\api-single"
$apiLatest = "c:\Users\hp\Desktop\File_Management\Backend\publish\latest"

if (-not (Test-Path $apiSingle)) { New-Item -ItemType Directory -Path $apiSingle -Force }
if (-not (Test-Path $apiLatest)) { New-Item -ItemType Directory -Path $apiLatest -Force }

Copy-Item -Path "$backendPublish\*" -Destination $apiSingle -Recurse -Force -Exclude "api-single","latest"
Copy-Item -Path "$backendPublish\*" -Destination $apiLatest -Recurse -Force -Exclude "api-single","latest"

Write-Host "Backend published successfully!" -ForegroundColor Green

Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " 2. PUBLISHING REACT FRONTEND TO ALL PUBLISH FOLDERS... " -ForegroundColor Yellow
Write-Host "========================================================" -ForegroundColor Cyan

Set-Location -Path "c:\Users\hp\Desktop\File_Management\react-app"
npm run build

$distPath = "c:\Users\hp\Desktop\File_Management\react-app\dist"
$uiPublish = "c:\Users\hp\Desktop\File_Management\react-app\publish"
$uiSingle = "c:\Users\hp\Desktop\File_Management\react-app\publish\ui-single"

if (-not (Test-Path $uiPublish)) { New-Item -ItemType Directory -Path $uiPublish -Force }
if (-not (Test-Path $uiSingle)) { New-Item -ItemType Directory -Path $uiSingle -Force }

Copy-Item -Path "$distPath\*" -Destination $uiPublish -Recurse -Force
Copy-Item -Path "$distPath\*" -Destination $uiSingle -Recurse -Force

Write-Host "Frontend published successfully!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan
Write-Host " ALL BACKEND AND FRONTEND BUILDS READY IN PUBLISH FOLDERS!" -ForegroundColor Green
Write-Host "========================================================" -ForegroundColor Cyan
