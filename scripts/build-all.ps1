param([switch]$VerifyOnly)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$devices = 'desktop', 'tablet', 'mobile'

$inventory = Join-Path $root '.catavor-frontend.sha256'
if (-not $VerifyOnly) {
    # A failed rebuild must never leave a previous success marker in place.
    if (Test-Path -LiteralPath $inventory -PathType Leaf) {
        Remove-Item -LiteralPath $inventory
    }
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
}

$hashes = foreach ($device in $devices) {
    $output = Join-Path $root "public/$device"
    $files = Get-ChildItem -LiteralPath $output -Recurse -Force -File | Sort-Object -Property FullName
    if (-not $files) { throw "No frontend files for $device." }
    foreach ($file in $files) {
        $relative = $file.FullName.Substring($root.Length + 1).Replace('\', '/')
        $stream = $file.OpenRead()
        $sha = [Security.Cryptography.SHA256]::Create()
        try {
            $digest = [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '').ToLowerInvariant()
        }
        finally {
            $sha.Dispose()
            $stream.Dispose()
        }
        "$digest  $relative"
    }
}
$contents = ($hashes -join [char]10) + [char]10
if ($VerifyOnly) {
    if (-not (Test-Path -LiteralPath $inventory -PathType Leaf) -or
        [IO.File]::ReadAllText($inventory) -cne $contents) {
        throw 'Frontend inventory missing or different. Rebuild all three bundles.'
    }
} else {
    [IO.File]::WriteAllText($inventory, $contents, [Text.UTF8Encoding]::new($false))
}
Write-Host 'Desktop, tablet and mobile bundles verified in public/.'
