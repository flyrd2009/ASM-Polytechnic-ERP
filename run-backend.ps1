$usbRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$usbData = Join-Path $usbRoot "backend\data"
$tmpData = Join-Path $env:TEMP "asm-erp-live"
New-Item -ItemType Directory -Path $tmpData -Force | Out-Null

# 1. Copy DB from USB -> Fast Internal SSD (%TEMP%)
foreach ($fn in @("asm_erp.sqlite", "asm_erp.sqlite-wal", "asm_erp.sqlite-shm")) {
  $src = Join-Path $usbData $fn
  if (Test-Path -LiteralPath $src) {
    Copy-Item -LiteralPath $src -Destination (Join-Path $tmpData $fn) -Force
  }
}

$env:SQLITE_STORAGE = Join-Path $tmpData "asm_erp.sqlite"
Write-Host "Running DB on fast SSD: $env:SQLITE_STORAGE" -ForegroundColor Green

try {
  Push-Location (Join-Path $usbRoot "backend")
  npm start
} finally {
  Pop-Location
  # 2. Sync updated DB back from SSD -> USB when you press Ctrl+C
  Write-Host "`nSyncing database back to USB..." -ForegroundColor Cyan
  foreach ($fn in @("asm_erp.sqlite", "asm_erp.sqlite-wal", "asm_erp.sqlite-shm")) {
    $src = Join-Path $tmpData $fn
    if (Test-Path -LiteralPath $src) {
      Copy-Item -LiteralPath $src -Destination (Join-Path $usbData $fn) -Force
    }
  }
  Write-Host "Done! Safe to unplug USB." -ForegroundColor Green
}