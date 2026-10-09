Add-Type -AssemblyName System.Drawing
$srcPath = "C:\Users\hp\Desktop\File_Management\Apk\logo\company's logo.jpeg"
$img = [System.Drawing.Image]::FromFile($srcPath)

$mipmaps = @('mipmap-hdpi', 'mipmap-mdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi')
foreach ($m in $mipmaps) {
    $outPath = "C:\Users\hp\Desktop\File_Management\Apk\android\app\src\main\res\$m\ic_launcher.png"
    $img.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
    Write-Host "Saved valid PNG to $outPath"
}
$img.Dispose()
