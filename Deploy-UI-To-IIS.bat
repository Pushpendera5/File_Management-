@echo off
title Deploy UI to IIS
echo ========================================================
echo Deploying latest React UI publish build to IIS Physical Folder...
echo Source: c:\Users\hp\Desktop\File_Management\react-app\publish\ui-single
echo Target: C:\inetpub\wwwroot\fms-ui
echo ========================================================

xcopy /E /Y /I "c:\Users\hp\Desktop\File_Management\react-app\publish\ui-single\*" "C:\inetpub\wwwroot\fms-ui\"

if %ERRORLEVEL% EQU 0 (
    echo.
    echo [SUCCESS] Frontend deployed to C:\inetpub\wwwroot\fms-ui successfully!
    echo Please open your browser and press Ctrl + F5 to reload.
) else (
    echo.
    echo [ERROR] Failed to copy files. Please ensure you ran this batch file as Administrator!
)
echo.
pause
