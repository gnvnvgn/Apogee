@echo off
rem Double-click this file to run Apogee on a Windows computer.
setlocal
title Apogee
cd /d "%~dp0"

where node >nul 2>nul
if not errorlevel 1 goto run

echo Apogee needs Node.js, a free program that runs the site.
where winget >nul 2>nul
if errorlevel 1 goto manual
choice /c YN /m "Install Node.js now"
if errorlevel 2 goto manual
winget install --id OpenJS.NodeJS.LTS -e --source winget
rem This window does not know the new program yet, so point to it.
set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if not errorlevel 1 goto run

:manual
echo.
echo Install Node.js from https://nodejs.org and open this file again.
pause
exit /b 1

:run
node scripts\start.mjs
if errorlevel 1 pause
