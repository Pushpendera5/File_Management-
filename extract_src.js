const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('Extracting react-app/src from File_Management.zip...');
const powershellCmd = `
$zipPath = 'c:\\Users\\hp\\Desktop\\File_Management.zip'
$targetDir = 'c:\\Users\\hp\\Desktop\\File_Management\\react-app\\src'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
if (-not (Test-Path $targetDir)) { New-Item -ItemType Directory -Path $targetDir -Force }

foreach ($entry in $zip.Entries) {
    $fn = $entry.FullName.Replace('\\', '/')
    if ($fn -like '*react-app/src/*') {
        $rel = $fn -replace '^.*?react-app/src/', ''
        if ($rel) {
            $dest = Join-Path $targetDir $rel
            $dir = [System.IO.Path]::GetDirectoryName($dest)
            if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
            if ($entry.Name) {
                [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)
            }
        }
    }
}
$zip.Dispose()
Write-Host 'SUCCESS_EXTRACTED'
`;

fs.writeFileSync('temp_extract.ps1', powershellCmd);
try {
  const output = execSync('powershell -ExecutionPolicy Bypass -File temp_extract.ps1', { encoding: 'utf8' });
  console.log(output);
} finally {
  try { fs.unlinkSync('temp_extract.ps1'); } catch {}
}
