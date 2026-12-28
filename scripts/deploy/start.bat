@echo off
rem ITtools: run directly with java -jar (no service). Close this window to stop.
setlocal
cd /d "%~dp0"
if not exist "logs" mkdir "logs"
if exist "logs\console.log" move /y "logs\console.log" "logs\console.prev.log" >nul 2>&1
rem Disable Windows Console QuickEdit mode so accidental clicks never freeze stdout/stderr
powershell -NoProfile -Command "$k=Add-Type -MemberDefinition '[DllImport(\"kernel32.dll\")]public static extern IntPtr GetStdHandle(int n);[DllImport(\"kernel32.dll\")]public static extern bool GetConsoleMode(IntPtr h,out uint m);[DllImport(\"kernel32.dll\")]public static extern bool SetConsoleMode(IntPtr h,uint m);' -Name Win32Console -Namespace ITtools -PassThru; $h=$k::GetStdHandle(-10); $m=0; if($k::GetConsoleMode($h,[ref]$m)){ $m=($m -band (-bnot 0x40)) -bor 0x80; [void]$k::SetConsoleMode($h,$m) }" >nul 2>&1
set DB_URL=jdbc:postgresql://localhost:5432/ittools
set DB_USER=ittools
set DB_PASSWORD=CHANGE_ME
set STORAGE_ROOT=%~dp0data\storage
set PYTHON_RUNNER=disabled
echo ITtools is starting on http://localhost:8300 ...
echo Runtime logs: logs\application.log  (stdout/stderr: logs\console.log)
echo Keep this window open. Close it or press Ctrl+C to stop.
java -Dfile.encoding=UTF-8 -jar ittools.jar > "logs\console.log" 2>&1
echo.
echo ITtools exited. Check logs\console.log and logs\application.log for details.
pause
