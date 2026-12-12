@echo off
setlocal
cd /d "%~dp0"
if not exist "local-windows8\start-local.bat" (
  echo ERROR: local-windows8\start-local.bat was not found.
  echo Extract the complete ZIP archive first.
  pause
  exit /b 1
)
call "local-windows8\start-local.bat"
