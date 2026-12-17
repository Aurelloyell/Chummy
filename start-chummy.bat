@echo off
cd /d "%~dp0"

rem If Chummy is already listening, reuse it instead of crashing with EADDRINUSE.
node -e "fetch('http://127.0.0.1:4848/api/health').then(r=>r.json()).then(j=>process.exit(j&&j.ok===true?0:1)).catch(()=>process.exit(1))" >nul 2>nul
if not errorlevel 1 (
  echo Chummy is already running at http://127.0.0.1:4848
  echo Reusing the running copy. Close that Chummy window first if you want to start a fresh one.
  start "" http://127.0.0.1:4848
  timeout /t 3 >nul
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

echo Starting Chummy on http://127.0.0.1:4848
start "" http://127.0.0.1:4848
node dist\server\server\index.js
if errorlevel 1 (
  echo.
  echo Chummy could not start. Read the message above and close any other Chummy window.
  pause
)
