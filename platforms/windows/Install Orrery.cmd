@echo off
rem Orrery OS for Windows: double-click to start the guided setup.
title Orrery OS setup
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1" %*
echo.
pause
