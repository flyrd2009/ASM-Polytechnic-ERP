$usbRoot  = Split-Path -Parent $MyInvocation.MyCommand.Path
$usbData  = Join-Path $usbRoot "backend\data"
$bakDir   = Join-Path $usbData "backups"
$tmpData  = Join-Path $env:TEMP "asm-erp-live\data"
$tmpVite  = Join-Path $env:TEMP "asm-erp-live\vite-cache"

New-Item -ItemType Directory -Path $tmpData, $tmpVite, $bakDir -Force | Out-Null

# 1. Copy DB from USB -> Fast Internal SSD
foreach ($fn in @("asm_erp.sqlite", "asm_erp.sqlite-wal", "asm_erp.sqlite-shm")) {
  $src = Join-Path $usbData $fn
  if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $tmpData $fn) -Force }
}

$env:SQLITE_STORAGE = Join-Path $tmpData "asm_erp.sqlite"
$env:VITE_CACHE_DIR = $tmpVite

Write-Host "=== ASM-ERP Unified Launcher ===" -ForegroundColor Cyan
Write-Host "DB (SSD): $env:SQLITE_STORAGE" -ForegroundColor Green

# 2. Start Frontend in a separate window
$feCmd = "Set-Location -LiteralPath '$usbRoot\frontend'; `$env:VITE_CACHE_DIR='$tmpVite'; npm run dev"
$feProc = Start-Process powershell -ArgumentList "-NoExit", "-Command", $feCmd -PassThru

try {
  # 3. Run Backend in current window
  Push-Location (Join-Path $usbRoot "backend")
  npm start
} finally {
  Pop-Location
  if ($feProc -and !$feProc.HasExited) { Stop-Process -Id $feProc.Id -Force -ErrorAction SilentlyContinue }

  # 4. Rolling safety backup on USB (keeps last 5) + sync updated DB back
  Write-Host "`nCreating safety backup & syncing DB back to USB..." -ForegroundColor Cyan
  $usbMainDb = Join-Path $usbData "asm_erp.sqlite"
  if (Test-Path -LiteralPath $usbMainDb) {
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    Copy-Item -LiteralPath $usbMainDb -Destination (Join-Path $bakDir "asm_erp-$stamp.sqlite") -Force
    Get-ChildItem $bakDir -Filter "asm_erp-*.sqlite" | Sort-Object LastWriteTime -Descending | Select-Object -Skip 5 | Remove-Item -Force
  }
  foreach ($fn in @("asm_erp.sqlite", "asm_erp.sqlite-wal", "asm_erp.sqlite-shm")) {
    $src = Join-Path $tmpData $fn
    if (Test-Path -LiteralPath $src) { Copy-Item -LiteralPath $src -Destination (Join-Path $usbData $fn) -Force }
  }
  Write-Host "Synced & backed up. Safe to unplug USB." -ForegroundColor Green
}