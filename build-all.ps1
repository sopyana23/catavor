# Keep both documented entry points on the same three-device build.
param([switch]$VerifyOnly)
& (Join-Path $PSScriptRoot 'scripts/build-all.ps1') -VerifyOnly:$VerifyOnly
