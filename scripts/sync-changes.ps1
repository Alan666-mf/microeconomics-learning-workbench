param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Message
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

$repo = Split-Path -Parent $PSScriptRoot
$branch = (git -C $repo branch --show-current).Trim()
if ($LASTEXITCODE -ne 0) { throw "Failed to determine git branch." }

if ($branch -ne "main") {
    throw "Expected branch main, found '$branch'."
}

git -C $repo add -A
if ($LASTEXITCODE -ne 0) { throw "git add failed." }

$stagedFiles = @(git -c core.quotepath=false -C $repo diff --cached --name-only)
if ($LASTEXITCODE -ne 0) { throw "git diff --cached failed." }

$blockedNames = @(".env", ".env.local", ".env.production", "api.env", "backup.key")
$textExtensions = @(
    ".md", ".txt", ".ps1", ".sh", ".yml", ".yaml", ".json", ".toml",
    ".xml", ".sql", ".ini", ".ts", ".tsx", ".mjs", ".cjs", ".js",
    ".jsx", ".vue", ".css", ".scss", ".sass", ".html", ".conf",
    ".service", ".timer", ".example", ".gitignore", ".gitattributes",
    ".py", ".env", ".pem", ".key", ".cfg"
)
$secretPatterns = @(
    "-----BEGIN [A-Z ]*PRIVATE KEY-----",
    "gh[pousr]_[A-Za-z0-9]{30,}",
    "github_pat_[A-Za-z0-9_]{20,}",
    "AKIA[0-9A-Z]{16}",
    "sk-[A-Za-z0-9]{20,}",
    "postgresql://[^:\s]+:[^@\s]+@[^\s]+"
)

foreach ($file in $stagedFiles) {
    $leaf = [System.IO.Path]::GetFileName($file)
    if ($blockedNames -contains $leaf) {
        git -C $repo reset | Out-Null
        throw "Blocked secret file staged: $file. Commit aborted."
    }

    $extension = [System.IO.Path]::GetExtension($file)
    if (-not ($textExtensions -contains $extension)) {
        continue
    }

    $path = Join-Path $repo $file
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
        continue
    }

    $content = Get-Content -LiteralPath $path -Raw
    foreach ($pattern in $secretPatterns) {
        if ($content -match $pattern) {
            git -C $repo reset | Out-Null
            throw "Potential secret found in $file. Commit aborted."
        }
    }
}

if ($stagedFiles.Count -gt 0) {
    git -C $repo commit -m $Message
    if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
}

git -C $repo push origin main
if ($LASTEXITCODE -ne 0) { throw "git push failed." }

$hash = (git -C $repo rev-parse --short HEAD).Trim()
$status = (git -C $repo status --short --branch).Trim()
Write-Output "Synced $hash"
Write-Output $status
