$ErrorActionPreference = 'Stop'
$courseRoot = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $courseRoot 'server.mjs')) -or -not (Test-Path -LiteralPath (Join-Path $courseRoot '.server/runtime.env'))) { throw 'Missing final workbench project files.' }
$archiveRuntime = Get-Content -LiteralPath (Join-Path $courseRoot '.server/runtime.env') -Raw
if ($archiveRuntime -notmatch '(?m)^PORT=24188\s*$' -or $archiveRuntime -notmatch '(?m)^PUBLIC_ORIGIN=https://study3\.zheoi\.com\s*$') { throw 'This script only deploys the Study3 final workbench.' }
Push-Location -LiteralPath $courseRoot
try {
    node scripts/stamp-assets.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Asset fingerprinting failed.' }
    npm run check
    if ($LASTEXITCODE -ne 0) { throw 'Checks failed.' }
    tar -czf .server/deploy.tgz server.mjs feedback.mjs run.sh package.json package-lock.json tailwind.config.cjs openapi-skill.json data/knowledge_base.json public .server/runtime.env
    if ($LASTEXITCODE -ne 0) { throw 'Packaging failed.' }
    scp .server/deploy.tgz linux:/tmp/xcs3-deploy.tgz
    if ($LASTEXITCODE -ne 0) { throw 'Upload failed.' }
    ssh linux "cd /home/y/*/*3/.server/.. && mv -f /tmp/xcs3-deploy.tgz .server/deploy.tgz && tar -xzf .server/deploy.tgz && rm -f public/manual.html public/manual.css public/manual.js && chmod +x run.sh && node --check server.mjs"
    if ($LASTEXITCODE -ne 0) { throw 'Remote preparation failed.' }
    $coursePanes = @(ssh linux "tmux list-panes -t xcs3-web -F '#{pane_id}'")
    if ($coursePanes.Count -ne 1 -or $coursePanes[0] -notmatch '^%\d+$') { throw 'Expected exactly one project pane.' }
    $coursePane = $coursePanes[0].Trim()
    ssh linux "tmux send-keys -t $coursePane C-c"
    if ($LASTEXITCODE -ne 0) { throw 'Could not stop project foreground service.' }
    ssh linux "tmux send-keys -t $coursePane -l 'cd /home/y/*/*3/.server/.. && ./run.sh' && tmux send-keys -t $coursePane Enter"
    if ($LASTEXITCODE -ne 0) { throw 'Could not start project service.' }
    $courseReady = $false
    for ($courseAttempt = 0; $courseAttempt -lt 10; $courseAttempt++) {
        ssh linux "curl -fsS http://127.0.0.1:24188/api/health"
        if ($LASTEXITCODE -eq 0) { $courseReady = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $courseReady) { throw 'Origin health check failed.' }
    curl.exe -fsS https://study3.zheoi.com/api/health
    if ($LASTEXITCODE -ne 0) { throw 'Public health check failed.' }
    Write-Output 'Deployed https://study3.zheoi.com on xcs3-web / 127.0.0.1:24188'
} finally { Pop-Location }
