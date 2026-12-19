$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$devices = 'desktop', 'tablet', 'mobile'

foreach ($device in $devices) {
    $manifest = Join-Path $root "frontend/$device/package.json"
    if (-not (Test-Path -LiteralPath $manifest -PathType Leaf)) {
        throw "Missing frontend manifest for $device."
    }
}

foreach ($device in $devices) {
    Write-Host "Building $device..."
    Push-Location -LiteralPath (Join-Path $root "frontend/$device")
    try {
        $started = [DateTime]::UtcNow
        npm run build
        if ($LASTEXITCODE -ne 0) {
            throw "Build failed for $device (exit code $LASTEXITCODE)."
        }
        $output = Join-Path $root "public/$device"
        $index = Get-Item -LiteralPath (Join-Path $output 'index.html')
        $pattern = '<script[^>]*\bsrc="/' + $device + '/(assets/[A-Za-z0-9_.-]+\.js)"'
        $entry = [regex]::Match((Get-Content -Raw -LiteralPath $index.FullName), $pattern)
        if ($index.LastWriteTimeUtc -lt $started -or -not $entry.Success) {
            throw "Missing or stale index for $device."
        }
        $asset = Get-Item -LiteralPath (Join-Path $output $entry.Groups[1].Value)
        if ($asset.PSIsContainer -or $asset.Length -eq 0 -or $asset.LastWriteTimeUtc -lt $started) {
            throw "Missing or stale JavaScript bundle for $device."
        }
    }
    finally {
        Pop-Location
    }
}
Write-Host 'Desktop, tablet and mobile bundles verified in public/.'
