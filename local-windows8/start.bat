@echo off
setlocal
cd /d "%~dp0"
title Danial Local AI Launcher

echo.
echo ==========================================
echo       DANIAL LOCAL AI - WINDOWS 8
echo ==========================================
echo.

if not exist "%~dp0koboldcpp-oldpc.exe" (
  echo ERROR: koboldcpp-oldpc.exe is missing.
  echo Run setup.bat and check the download.
  pause
  exit /b 1
)
if not exist "%~dp0models\qwen2.5-1.5b-instruct-q4_k_m.gguf" (
  echo ERROR: The Qwen model file is missing.
  echo Expected file:
  echo %~dp0models\qwen2.5-1.5b-instruct-q4_k_m.gguf
  pause
  exit /b 1
)

set PYTHON_CMD=
where py >nul 2>nul
if not errorlevel 1 set PYTHON_CMD=py -3.8
if "%PYTHON_CMD%"=="" (
  where python >nul 2>nul
  if not errorlevel 1 set PYTHON_CMD=python
)
if "%PYTHON_CMD%"=="" (
  echo ERROR: Python was not found.
  pause
  exit /b 1
)

echo [1/2] Starting KoboldCpp in a separate visible window...
start "Danial KoboldCpp - keep this window open" /D "%~dp0" "%~dp0koboldcpp-oldpc.exe" --model "%~dp0models\qwen2.5-1.5b-instruct-q4_k_m.gguf" --host 127.0.0.1 --port 5001 --contextsize 2048 --gpulayers 0

echo.
echo [2/2] Waiting 15 seconds for the model engine to initialize...
timeout /t 15 /nobreak

echo.
echo Starting Danial Persian interface...
echo Keep both black windows open.
echo Open http://127.0.0.1:8787 in Chrome.
echo.
%PYTHON_CMD% "%~dp0server.py"
echo.
echo Danial bridge stopped. Check the error above.
pause
