$ErrorActionPreference = "Stop"
$ModelUrl = "http://127.0.0.1:5001"
$ProxyPrefix = "http://127.0.0.1:8787/"
$Cloudflared = Join-Path $PSScriptRoot "cloudflared.exe"

Write-Host "Danial local AI bridge - Windows 8" -ForegroundColor Cyan
$SecureToken = Read-Host "Paste DANIAL_LOCAL_AI_TOKEN from Render (input hidden)" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureToken)
try { $Token = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if ([string]::IsNullOrWhiteSpace($Token) -or $Token.Length -lt 32) { Write-Host "Invalid token." -ForegroundColor Red; exit 2 }

try {
  $null = Invoke-WebRequest -Uri "$ModelUrl/v1/models" -UseBasicParsing -TimeoutSec 5
} catch {
  if (-not $_.Exception.Response) { Write-Host "KoboldCpp is not responding at $ModelUrl. Open it first; default API port is 5001." -ForegroundColor Red; exit 3 }
}

if (-not (Test-Path $Cloudflared)) {
  Write-Host "cloudflared.exe is missing. Download the Windows 8 legacy build and place it beside this file:" -ForegroundColor Yellow
  Write-Host "64-bit: https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-amd64.exe"
  Write-Host "32-bit: https://github.com/cloudflare/cloudflared/releases/download/2023.8.2/cloudflared-windows-386.exe"
  exit 4
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($ProxyPrefix)
try { $Listener.Start() } catch {
  Write-Host "Could not open local port 8787. Run START-BRIDGE.bat as Administrator." -ForegroundColor Red
  exit 5
}
Write-Host "Secure local proxy is running at 127.0.0.1:8787" -ForegroundColor Green
Write-Host "Starting temporary HTTPS tunnel in a second window..."
Start-Process -FilePath $Cloudflared -ArgumentList "tunnel --url http://127.0.0.1:8787 --no-autoupdate" -WorkingDirectory $PSScriptRoot

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response
    try {
      $Auth = $Req.Headers["Authorization"]
      if ($Auth -cne ("Bearer " + $Token)) { $Res.StatusCode = 401; $Res.Close(); continue }
      $Path = $Req.Url.AbsolutePath
      if (($Req.HttpMethod -eq "POST" -and $Path -ne "/v1/chat/completions") -or
          ($Req.HttpMethod -eq "GET" -and $Path -ne "/v1/models") -or
          ($Req.HttpMethod -notin @("GET","POST"))) {
        $Res.StatusCode = 404; $Res.Close(); continue
      }
      $Target = [System.Net.HttpWebRequest]::Create("$ModelUrl$Path")
      $Target.Method = $Req.HttpMethod
      $Target.Headers["Authorization"] = "Bearer $Token"
      $Target.Timeout = 190000
      $Target.ReadWriteTimeout = 190000
      if ($Req.HttpMethod -eq "POST") {
        if ($Req.ContentLength64 -lt 1 -or $Req.ContentLength64 -gt 2000000) { $Res.StatusCode = 413; $Res.Close(); continue }
        $Target.ContentType = $Req.ContentType
        $Target.ContentLength = $Req.ContentLength64
        $InputStream = $Req.InputStream
        $OutputStream = $Target.GetRequestStream()
        $InputStream.CopyTo($OutputStream)
        $OutputStream.Close()
      }
      try { $ModelResponse = $Target.GetResponse() } catch [System.Net.WebException] {
        $ModelResponse = $_.Exception.Response
        if (-not $ModelResponse) { throw }
      }
      $Res.StatusCode = [int]$ModelResponse.StatusCode
      $Res.ContentType = $ModelResponse.ContentType
      $ModelResponse.GetResponseStream().CopyTo($Res.OutputStream)
      $ModelResponse.Close()
      $Res.Close()
    } catch {
      try { $Res.StatusCode = 502; $Res.Close() } catch {}
      Write-Host "A model request failed; prompt and response content were not logged." -ForegroundColor Yellow
    }
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
