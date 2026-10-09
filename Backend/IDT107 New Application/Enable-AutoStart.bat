@echo off
echo =======================================================
echo   Setting up Auto-Start for IDT-107 Desktop Agent
echo =======================================================

set TARGET_EXE=%~dp0IDT107DesktopAgent.exe
set SHORTCUT_PATH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\IDT107DesktopAgent.lnk

powershell -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut('%SHORTCUT_PATH%'); $s.TargetPath='%TARGET_EXE%'; $s.WorkingDirectory='%~dp0'; $s.Save()"

echo [SUCCESS] Auto-Start enabled successfully!
echo IDT107DesktopAgent will now start automatically whenever this PC turns on.
pause
