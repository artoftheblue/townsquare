@echo off
cd /d "%~dp0server"
where node >nul 2>nul || (echo Node.js is needed to host. Get it from https://nodejs.org & pause & exit /b 1)
if not exist node_modules\ws\package.json (
  echo Installing the relay, one time only...
  call npm install --omit=dev --no-audit --no-fund --loglevel=error || (pause & exit /b 1)
)
node host.js %*
pause
