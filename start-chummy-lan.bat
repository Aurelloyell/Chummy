@echo off
cd /d "%~dp0"

rem If Chummy is already listening on 4848, a second copy cannot bind the same port.
node -e "fetch('http://127.0.0.1:4848/api/health').then(r=>r.json()).then(j=>process.exit(j&&j.ok===true?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if not errorlevel 1 (
  echo Chummy is already running on port 4848.
  echo To start in LAN mode, close the existing Chummy window first, then run this file again.
  start "" http://127.0.0.1:4848
  timeout /t 4 >nul
  exit /b 0
)

if not exist "dist\server\server\index.js" (
  echo Building Chummy first...
  call npm run build
  if errorlevel 1 (
    echo.
    echo Build failed. See the messages above.
    pause
    exit /b 1
  )
)

set HOST=0.0.0.0
set PORT=4848
echo Starting Chummy in LAN mode (accessible from other devices on your network)...
start "" http://127.0.0.1:4848
node dist\server\server\index.js
if errorlevel 1 (
  echo.
  echo Chummy could not start. Read the message above and close any other Chummy window.
  pause
)
