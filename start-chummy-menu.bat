@echo off
chcp 65001 >nul
title Chummy Control Deck
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Chummy needs Node.js 18 or newer.
  echo Install it from https://nodejs.org then run this file again.
  echo.
  pause
  exit /b 1
)

node scripts\launcher.mjs --menu %*
set "CHUMMY_EXIT=%ERRORLEVEL%"
if not "%CHUMMY_EXIT%"=="0" pause
exit /b %CHUMMY_EXIT%
