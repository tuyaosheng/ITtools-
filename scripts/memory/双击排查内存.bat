@echo off
setlocal
echo 1. Quick check - 1 minute (default)
echo 2. Classroom check - 30 minutes
choice /C 12 /T 10 /D 1 /M "Choose duration"
if errorlevel 2 (
  powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0memory.ps1" -Samples 61 -Interval 30
) else (
  powershell.exe -NoLogo -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0memory.ps1"
)
if errorlevel 1 echo Check failed. See the message above.
pause
