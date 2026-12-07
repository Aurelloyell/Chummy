@echo off
cd /d "%~dp0"
if not exist "dist\server\server\index.js" (
  echo Building Chummy first...
  call npm run build
)
echo Starting Chummy on http://127.0.0.1:4848
start "" http://127.0.0.1:4848
node dist/server/server/index.js
