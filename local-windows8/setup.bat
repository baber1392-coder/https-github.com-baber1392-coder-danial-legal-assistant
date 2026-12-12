@echo off
setlocal
cd /d "%~dp0"
if not exist "models" mkdir "models"

echo.
echo DANIAL LOCAL AI - WINDOWS 8 SETUP
echo This installer tries PowerShell, Windows BITS, then Python.
echo.

if not exist "koboldcpp-oldpc.exe" (
  echo [1/2] Downloading KoboldCpp...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/LostRuins/koboldcpp/releases/latest/download/koboldcpp-oldpc.exe' -OutFile 'koboldcpp-oldpc.exe'"
  if errorlevel 1 (
    echo PowerShell download failed. Trying Windows BITS...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-BitsTransfer -Source 'https://github.com/LostRuins/koboldcpp/releases/latest/download/koboldcpp-oldpc.exe' -Destination 'koboldcpp-oldpc.exe'"
  )
  if errorlevel 1 (
    echo BITS download failed. Trying Python 3.8...
    py -3.8 -c "import urllib.request; urllib.request.urlretrieve('https://github.com/LostRuins/koboldcpp/releases/latest/download/koboldcpp-oldpc.exe','koboldcpp-oldpc.exe')"
  )
  if errorlevel 1 (
    echo.
    echo AUTOMATIC DOWNLOAD FAILED.
    echo Your Windows network security is blocking HTTPS downloads.
    echo Opening the official download page in your browser.
    start "" "https://github.com/LostRuins/koboldcpp/releases"
    echo Download the Windows oldpc executable and save it into this folder:
    echo %CD%
    pause
    exit /b 1
  )
)

if not exist "models\qwen2.5-1.5b-instruct-q4_k_m.gguf" (
  echo [2/2] Downloading Qwen2.5 1.5B model, about 1 GB...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf' -OutFile 'models\qwen2.5-1.5b-instruct-q4_k_m.gguf'"
  if errorlevel 1 (
    echo PowerShell download failed. Trying Windows BITS...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-BitsTransfer -Source 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf' -Destination 'models\qwen2.5-1.5b-instruct-q4_k_m.gguf'"
  )
  if errorlevel 1 (
    echo BITS download failed. Trying Python 3.8...
    py -3.8 -c "import urllib.request; urllib.request.urlretrieve('https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf','models/qwen2.5-1.5b-instruct-q4_k_m.gguf')"
  )
  if errorlevel 1 (
    echo.
    echo AUTOMATIC MODEL DOWNLOAD FAILED.
    echo Opening the official model download in your browser.
    start "" "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf"
    echo Save the downloaded file into this folder:
    echo %CD%\models
    pause
    exit /b 1
  )
)

if not exist "koboldcpp-oldpc.exe" (
  echo ERROR: KoboldCpp file is missing.
  pause
  exit /b 1
)
if not exist "models\qwen2.5-1.5b-instruct-q4_k_m.gguf" (
  echo ERROR: model file is missing.
  pause
  exit /b 1
)

echo.
echo SETUP FILES ARE READY.
echo Now double-click START-DANIAL.bat in the project root folder.
pause
