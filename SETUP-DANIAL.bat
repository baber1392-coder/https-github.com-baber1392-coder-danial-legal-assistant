@echo off
setlocal
cd /d "%~dp0"
if not exist "local-windows8\setup.bat" (
  echo ERROR: local-windows8\setup.bat was not found.
  echo Extract the complete ZIP archive first. Do not run this from the Downloads folder.
  pause
  exit /b 1
)
echo Starting Danial Local AI setup...
call "local-windows8\setup.bat"
