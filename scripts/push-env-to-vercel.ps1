<#
.SYNOPSIS
    Copies the values in .env.local to your Vercel project's environment variables.

.DESCRIPTION
    Run these once in the project folder first:
      npx vercel login
      npx vercel link
    Then:
      .\scripts\push-env-to-vercel.ps1 -SiteUrl https://your-app.vercel.app

    NEXT_PUBLIC_SITE_URL is only pushed when you pass -SiteUrl (so localhost is never sent to production).
    Empty values are skipped. Prefer the dashboard? Add the same variables in
    Vercel > Project > Settings > Environment Variables.

.PARAMETER Environment
    production (default) or development.
#>
[CmdletBinding()]
param(
    [string]$EnvFile = ".env.local",
    [ValidateSet('production', 'development')][string]$Environment = 'production',
    [string]$SiteUrl
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $EnvFile)) {
    throw "Cannot find $EnvFile. Run this script from the project folder."
}

foreach ($line in (Get-Content -LiteralPath $EnvFile)) {
    $t = $line.Trim()
    if ($t -eq '' -or $t.StartsWith('#')) { continue }
    $i = $t.IndexOf('=')
    if ($i -lt 1) { continue }

    $key = $t.Substring(0, $i).Trim()
    $value = $t.Substring($i + 1).Trim().Trim('"')

    if ($key -eq 'NEXT_PUBLIC_SITE_URL') {
        if ($SiteUrl) { $value = $SiteUrl }
        else { Write-Warning "Skipping NEXT_PUBLIC_SITE_URL (pass -SiteUrl https://your-app.vercel.app)"; continue }
    }
    if ([string]::IsNullOrWhiteSpace($value)) {
        Write-Warning "Skipping $key (empty)"
        continue
    }

    Write-Host "Setting $key ($Environment)"
    $value | npx --yes vercel@latest env add $key $Environment --force
    if ($LASTEXITCODE -ne 0) { Write-Warning "Could not set $key. Add it in the Vercel dashboard instead." }
}

Write-Host ""
Write-Host "Done. Redeploy so the new values are used: npx vercel --prod" -ForegroundColor Green