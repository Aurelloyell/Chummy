@echo off
cd /d "%~dp0"
if not exist "dist\server\server\index.js" (
  echo Building Chummy first...
  call npm run build
)
set HOST=0.0.0.0
set PORT=4848
echo Starting Chummy in LAN mode (accessible from other devices on your network)...
start "" http://127.0.0.1:4848
node dist/server/server/index.js
