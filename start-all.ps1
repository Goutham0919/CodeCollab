# start-all.ps1 — starts all 6 backend services + frontend in separate windows
$root = $PSScriptRoot

$env_file = "$root\.env"

$services = @(
    @{ Name="API-Gateway";    Dir="services\api-gateway";           Port=3000 },
    @{ Name="Auth-Service";   Dir="services\auth-service";          Port=3001 },
    @{ Name="Collab-Service"; Dir="services\collaboration-service"; Port=3002 },
    @{ Name="AI-Service";     Dir="services\ai-service";            Port=3003 },
    @{ Name="Exec-Service";   Dir="services\execution-service";     Port=3004 },
    @{ Name="Notif-Service";  Dir="services\notification-service";  Port=3005 }
)

Write-Host "`n🚀 Starting CodeCollab Platform...`n" -ForegroundColor Cyan

foreach ($svc in $services) {
    $path = Join-Path $root $svc.Dir
    $cmd  = "cd '$path'; Get-Content '$env_file' | ForEach-Object { if(`$_ -match '^([^#=]+)=(.*)$') { [System.Environment]::SetEnvironmentVariable(`$matches[1].Trim(), `$matches[2].Trim()) } }; node src/index.js"
    Start-Process powershell -ArgumentList "-NoExit", "-Command", $cmd -WindowStyle Normal
    Write-Host "  ✅ Started $($svc.Name) on port $($svc.Port)" -ForegroundColor Green
    Start-Sleep -Milliseconds 500
}

# Frontend
$frontendPath = Join-Path $root "frontend"
$frontendCmd  = "cd '$frontendPath'; npm.cmd run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendCmd -WindowStyle Normal
Write-Host "  ✅ Started Frontend on port 5173" -ForegroundColor Green

Write-Host "`n✨ All services started!`n" -ForegroundColor Cyan
Write-Host "  🌐 Open: http://localhost:5173" -ForegroundColor Yellow
Write-Host "  🔧 API:  http://localhost:3000/health`n" -ForegroundColor Yellow
