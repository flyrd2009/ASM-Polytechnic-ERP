param(
    [string]$Ports = "5170,5171,5172,5173,5174,5175",
    [string]$Cwd = "C:\Users\flyrd2009\Desktop\asm-polytechnic-erp 7\asm-polytechnic-erp\frontend"
)

$portArray = $Ports -split ',' | ForEach-Object { [int]$_.Trim() }
$cwdLower = $Cwd.ToLower()

foreach ($p in $portArray) {
    $out = netstat -ano | findstr ":"
    if ($out) {
        $lines = $out -split "
"
        foreach ($line in $lines) {
            $parts = $line -split '\s+' | Where-Object { $_ }
            $procId = $parts[-1]
            if ($procId -and $procId -match '^\d+$') {
                $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$procId"
                if ($proc) {
                    if ($proc.ExecutablePath) {
                        $path = $proc.ExecutablePath.ToLower()
                        if ($path -like '*node*' -or $path -like '*vite*' -or $path -like "$cwdLower*") {
                            taskkill /PID $procId /F
                            Write-Host "Killed PID $procId on port $p"
                        }
                    }
                }
            }
        }
    }
}
