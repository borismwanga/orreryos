<#
.SYNOPSIS
  Guided Orrery OS setup for Windows: checks what's needed, asks a few questions, then runs install.ps1.
  Start it by double-clicking "Install Orrery.cmd". It installs no other software.

.DESCRIPTION
  Any answer can be given as a parameter to skip its question:
    setup.ps1 -HostCode 0xD01 -Palette b -Layout sides -Wallpaper yes
  -DryRun prints the install command instead of running it.
#>
[CmdletBinding()]
param(
  [string] $HostCode,
  [ValidateSet('a', 'b', 'c')] [string] $Palette,
  [ValidateSet('main', 'sides')] [string] $Layout,
  [ValidateSet('yes', 'no')] [string] $Wallpaper,
  [switch] $DryRun
)
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Repo = (Resolve-Path (Join-Path $Here '..\..')).Path
$E = [char]27

function Rgb($hex) { $h = $hex.TrimStart('#'); '{0};{1};{2}' -f [Convert]::ToInt32($h.Substring(0, 2), 16), [Convert]::ToInt32($h.Substring(2, 2), 16), [Convert]::ToInt32($h.Substring(4, 2), 16) }
function Head($t) { Write-Host ""; Write-Host "// $t" -ForegroundColor White; Write-Host "────────────────────────────────────────" -ForegroundColor DarkGray }
function Line($status, $label, $detail) {
  $c = @{ ' OK ' = 'White'; 'MISS' = 'DarkGray'; 'NOTE' = 'Gray' }[$status]
  Write-Host "  $status " -ForegroundColor $c -NoNewline; Write-Host ("{0,-18}" -f $label) -NoNewline; Write-Host $detail -ForegroundColor DarkGray
}
function Ask($question, $default) {
  $a = Read-Host "  $question [$default]"
  if ([string]::IsNullOrWhiteSpace($a)) { return $default } else { return $a.Trim() }
}

Write-Host "`nORRERY OS — WINDOWS SETUP" -ForegroundColor White

# ── 01 what's needed ─────────────────────────────────────────────────────────
Head 'CHECK.REQUIREMENTS'
# ORRERY_RAINMETER: path to Rainmeter.exe for portable installs; when set, only that path is checked
$candidates = if ($env:ORRERY_RAINMETER) { @($env:ORRERY_RAINMETER) } else { @("$env:ProgramFiles\Rainmeter\Rainmeter.exe", "${env:ProgramFiles(x86)}\Rainmeter\Rainmeter.exe") }
$rainmeter = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
$starship = (Get-Command starship -ErrorAction SilentlyContinue).Source
if (-not $starship) { $starship = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter starship.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName }
$wt = Test-Path (Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe')
$ff = [bool](Get-Command fastfetch -ErrorAction SilentlyContinue)

if ($rainmeter) { Line ' OK ' 'RAINMETER' 'desktop panels' } else { Line 'MISS' 'RAINMETER' 'required for the desktop panels' }
if ($starship) { Line ' OK ' 'STARSHIP' 'terminal prompt' } else { Line 'NOTE' 'STARSHIP' 'optional: without it the terminal uses the plain prompt' }
if ($wt) { Line ' OK ' 'WINDOWS TERMINAL' 'Orrery profile' } else { Line 'NOTE' 'WINDOWS TERMINAL' 'optional: no terminal profile without it' }
if ($ff) { Line ' OK ' 'FASTFETCH' 'system info' } else { Line 'NOTE' 'FASTFETCH' 'optional: config is installed anyway' }
if (-not (Test-Path (Join-Path $Here 'dist\palette-a'))) { Line 'MISS' 'ORRERY FILES' 'run: node design-system/build/build.mjs'; exit 1 }

if (-not $rainmeter) {
  Write-Host ""
  Write-Host "  Rainmeter isn't installed. Install it, then run this setup again:" -ForegroundColor Gray
  Write-Host "    winget install Rainmeter.Rainmeter" -ForegroundColor White
  Write-Host "    or download it from https://www.rainmeter.net" -ForegroundColor Gray
  if (-not $starship) {
    Write-Host "  Optional, for the Orrery prompt:" -ForegroundColor Gray
    Write-Host "    winget install Starship.Starship" -ForegroundColor White
  }
  Write-Host ""
  exit 1
}

# ── 02 this machine ──────────────────────────────────────────────────────────
Head 'HOST.CODE'
$record = Join-Path $env:USERPROFILE '.config\orrery\install.json'
$saved = $null
if (Test-Path $record) { $saved = (Get-Content $record -Raw | ConvertFrom-Json) }
if (-not $HostCode) {
  if ($saved -and $saved.host) { $suggest = $saved.host; $why = 'used last time' }
  elseif (Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue) { $suggest = '0xL14'; $why = 'laptop: L + screen size in inches, e.g. 0xL13' }
  else { $suggest = '0xD01'; $why = 'desktop: D + a number, e.g. 0xD01' }
  Write-Host "  Shown in every panel header, like // SYS.0xD01 ($why)." -ForegroundColor DarkGray
  do {
    $HostCode = (Ask 'Host code' $suggest).ToUpper().Replace('0X', '0x')
    $valid = $HostCode -match '^0x[0-9A-Z]{2,5}$'
    if (-not $valid) { Write-Host "  Use 0x followed by 2 to 5 letters or digits, e.g. 0xD01." -ForegroundColor DarkGray }
  } until ($valid)
}
if ($HostCode -match '^0x(.+)$') { $HostCode = '0x' + $Matches[1].ToUpper() }
if ($HostCode -notmatch '^0x[0-9A-Z]{2,5}$') { Line 'MISS' 'HOST' "$HostCode isn't valid: use 0x + 2 to 5 letters or digits, e.g. 0xD01"; exit 1 }
Line ' OK ' 'HOST' $HostCode

# ── 03 palette ───────────────────────────────────────────────────────────────
Head 'PALETTE'
if (-not $Palette) {
  $tokens = Get-Content (Join-Path $Repo 'design-system\dist\tokens.json') -Raw | ConvertFrom-Json
  $names = @{ a = 'STRICT MONO  default, the V1 desktop'; b = 'BLUE         cool greys, blue accent'; c = 'MONO+SIGNAL  greys, blue only for focus' }
  foreach ($id in 'a', 'b', 'c') {
    $p = $tokens.palettes.$id
    $sw = ($p.bg, $p.muted, $p.key, $p.bright, $p.accent | ForEach-Object { "$E[38;2;$(Rgb $_)m■$E[0m" }) -join ' '
    Write-Host "  $($id.ToUpper())  $sw   $($names[$id])"
  }
  do { $Palette = (Ask 'Palette A, B or C' 'A').ToLower() } until ($Palette -in 'a', 'b', 'c')
}
Line ' OK ' 'PALETTE' $Palette.ToUpper()

# ── 04 layout ────────────────────────────────────────────────────────────────
Head 'LAYOUT'
Add-Type -AssemblyName System.Windows.Forms
$screens = @([System.Windows.Forms.Screen]::AllScreens).Count
if (-not $Layout) {
  if ($screens -lt 2) { $Layout = 'main'; Write-Host "  One screen found: panels go in its corners." -ForegroundColor DarkGray }
  else {
    Write-Host "  $screens screens found." -ForegroundColor DarkGray
    Write-Host "  1  MAIN   all four panels in the corners of the main screen"
    Write-Host "  2  SIDES  PROCS + CHRONO on the leftmost screen, SYS + ORBIT on the rightmost"
    do { $c = Ask 'Layout 1 or 2' '1' } until ($c -in '1', '2')
    $Layout = @{ '1' = 'main'; '2' = 'sides' }[$c]
  }
}
Line ' OK ' 'LAYOUT' $Layout.ToUpper()

# ── 05 wallpaper ─────────────────────────────────────────────────────────────
if (-not $Wallpaper) {
  Head 'WALLPAPER'
  do { $w = (Ask 'Set a flat wallpaper in the palette colour? Y or N' 'Y').ToUpper() } until ($w -in 'Y', 'N')
  $Wallpaper = @{ 'Y' = 'yes'; 'N' = 'no' }[$w]
}

# ── run ──────────────────────────────────────────────────────────────────────
$runArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Here 'install.ps1'),
          '-HostCode', $HostCode, '-Palette', $Palette, '-Layout', $Layout)
if ($Wallpaper -eq 'no') { $runArgs += '-NoWallpaper' }
if ($DryRun) { Write-Host "`n  DRY RUN: powershell $($runArgs -join ' ')`n" -ForegroundColor Gray; exit 0 }
& powershell.exe @runArgs
exit $LASTEXITCODE
