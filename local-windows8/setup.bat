@echo off
setlocal
cd /d "%~dp0"
if not exist "models" mkdir "models"
echo Downloading KoboldCpp (older-PC compatibility build)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://github.com/LostRuins/koboldcpp/releases/latest/download/koboldcpp-oldpc.exe' -OutFile 'koboldcpp-oldpc.exe'"
if errorlevel 1 (
 echo KoboldCpp download failed. Download koboldcpp-oldpc.exe from the official releases page.
 pause
 exit /b 1
)
echo Downloading Qwen2.5 1.5B Q4_K_M model (about 1 GB)...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf' -OutFile 'models\qwen2.5-1.5b-instruct-q4_k_m.gguf'"
if errorlevel 1 (
 echo Model download failed. Download the GGUF file manually from the model page and place it in the models folder.
 pause
 exit /b 1
)
echo Setup downloads finished. Run start-local.bat.
pause
