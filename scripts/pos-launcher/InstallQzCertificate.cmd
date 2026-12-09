<# :
@echo off
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath '%~f0'" & exit /b)
set "QZCERT_SCRIPT=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "iex ([IO.File]::ReadAllText($env:QZCERT_SCRIPT))"
pause
exit /b
#>

$Server = "https://erp-test.blaueskreuz.ch"

function Install-QzCertificate {
    $qzDir = "$env:ProgramFiles\QZ Tray"
    if (-not (Test-Path $qzDir)) {
        Write-Host "QZ Tray is not installed ($qzDir)." -ForegroundColor Red
        return
    }

    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        $pem = (Invoke-RestMethod -UseBasicParsing "$Server/api/method/pos_next.api.qz.get_certificate").message
    } catch {
        Write-Host "Could not download the certificate from $Server. $($_.Exception.Message)" -ForegroundColor Red
        return
    }
    if ($pem -notmatch "BEGIN CERTIFICATE") {
        Write-Host "$Server did not return a certificate." -ForegroundColor Red
        return
    }

    $target = Join-Path $qzDir "BrockiPOS.crt"
    Set-Content -LiteralPath $target $pem -Encoding ASCII -NoNewline

    $props = "$qzDir\qz-tray.properties"
    $line = "authcert.override=" + ($target -replace '\\', '/')
    $content = if (Test-Path $props) { @(Get-Content $props | Where-Object { $_ -notmatch '^\s*authcert\.override\s*=' }) } else { @() }
    Set-Content $props ($content + $line) -Encoding ASCII

    Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like "$qzDir\*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
    Start-Process explorer.exe "`"$qzDir\qz-tray.exe`""

    Write-Host "Installed the certificate from $Server into QZ Tray and restarted it." -ForegroundColor Green
}
Install-QzCertificate
