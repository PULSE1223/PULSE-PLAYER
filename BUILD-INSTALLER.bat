@echo off
cd /d "%~dp0"
echo Installing dependencies...
call npm install
echo Building installer...
call npm run dist
echo.
echo Done. Your installer is in the dist folder.
pause
