# Launch the Aegis SOC demo: API + console in separate windows.
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'

Write-Host 'Starting Aegis API on http://127.0.0.1:8000 ...' -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backend'; python -m venv .venv; .\.venv\Scripts\Activate.ps1; if (!(Test-Path requirements.txt)) { exit }; pip install -r requirements.txt; python run.py"

Start-Sleep -Seconds 3

Write-Host 'Starting Aegis console on http://localhost:5173 ...' -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontend'; npm install; npm run dev"

Write-Host ''
Write-Host 'Open http://localhost:5173 in your browser.' -ForegroundColor Green
