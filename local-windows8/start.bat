@echo off
setlocal
cd /d "%~dp0"
if not exist "koboldcpp-oldpc.exe" (
  echo KoboldCpp executable is missing. Run setup.bat first.
  pause
  exit /b 1
)
if not exist "models\qwen2.5-1.5b-instruct-q4_k_m.gguf" (
  echo Model file is missing. Run setup.bat first.
  pause
  exit /b 1
)
where py >nul 2>nul
if errorlevel 1 (
  where python >nul 2>nul
  if errorlevel 1 (
    echo Python 3.8 or newer is required. Install a Windows-compatible Python first.
    pause
    exit /b 1
  )
  set PYTHON_CMD=python
) else (
  set PYTHON_CMD=py -3.8
)
start "Danial Local Model" /min "%~dp0koboldcpp-oldpc.exe" --model "%~dp0models\qwen2.5-1.5b-instruct-q4_k_m.gguf" --host 127.0.0.1 --port 5001 --contextsize 2048 --gpulayers 0
timeout /t 4 /nobreak >nul
%PYTHON_CMD% "%~dp0server.py"
