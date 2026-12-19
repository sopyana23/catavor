Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "Building Catavor Golang 1.26.12 Production Binary" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan

Set-Location -Path (Join-Path $PSScriptRoot "..\backend")

Write-Host "Running go mod verify..." -ForegroundColor Yellow
go mod verify
if ($LASTEXITCODE -ne 0) {
    Write-Host "go mod verify failed!" -ForegroundColor Red
    exit 1
}

Write-Host "Compiling server binary..." -ForegroundColor Yellow
go build -mod=readonly -ldflags="-s -w" -o catavor-server.exe ./cmd/server
if ($LASTEXITCODE -ne 0) {
    Write-Host "go build failed!" -ForegroundColor Red
    exit 1
}

Set-Location -Path (Join-Path $PSScriptRoot "..")
Write-Host ""
Write-Host "==============================================" -ForegroundColor Green
Write-Host "Build complete: backend/catavor-server.exe ready!" -ForegroundColor Green
Write-Host "==============================================" -ForegroundColor Green
