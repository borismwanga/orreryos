<#
.SYNOPSIS
  Guided Orrery OS setup for Windows: checks what's needed, asks a few questions, then runs install.ps1.
  Start it by double-clicking "Install Orrery.cmd". It installs no other software.

.DESCRIPTION
  Any answer can be given as a parameter to skip its question:
    setup.ps1 -HostCode 0xD01 -Palette b -Mode auto -Layout sides -Wallpaper engine -Moving yes -LockScreen yes -Icons yes -Colors yes -Admin no -Terminal all -Fastfetch yes
  -DryRun prints the install command instead of running it.
#>
[CmdletBinding()]
param(
  [string] $HostCode,
  [ValidateSet('a', 'b', 'c')] [string] $Palette,
  [ValidateSet('auto', 'dark', 'light')] [string] $Mode,
  [ValidateSet('main', 'sides')] [string] $Layout,
  [ValidateSet('flat', 'orrery', 'engine', 'mark', 'keep')] [string] $Wallpaper,
  [ValidateSet('yes', 'no')] [string] $Moving,
  [ValidateSet('yes', 'no')] [string] $LockScreen,
  [ValidateSet('yes', 'no')] [string] $Icons,
  [ValidateSet('yes', 'no')] [string] $Colors,
  [ValidateSet('yes', 'no')] [string] $Frames,
  [ValidateSet('yes', 'no')] [string] $Admin,
  [ValidateSet('all', 'orrery')] [string] $Terminal,
  [ValidateSet('yes', 'no')] [string] $Fastfetch,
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
  # default: the shared palette on SOL (D17), else A
  $def = 'A'
  try { $sp = (Invoke-RestMethod 'http://192.168.1.41:3012/api/settings' -TimeoutSec 3).palette; if ($sp -in 'a', 'b', 'c') { $def = $sp.ToUpper() } } catch {}
  do { $Palette = (Ask 'Palette A, B or C' $def).ToLower() } until ($Palette -in 'a', 'b', 'c')
}
Line ' OK ' 'PALETTE' $Palette.ToUpper()
# light mode (V1.1, D19): the same palette on paper
if (-not $Mode) {
  Write-Host "  1  AUTO   dark or light as Windows is set (Settings > Personalisation > Colours)"
  Write-Host "  2  DARK   always dark"
  Write-Host "  3  LIGHT  always light"
  do { $c = Ask 'Mode 1, 2 or 3' '1' } until ($c -in '1', '2', '3')
  $Mode = @{ '1' = 'auto'; '2' = 'dark'; '3' = 'light' }[$c]
}
Line ' OK ' 'MODE' $(if ($Mode -eq 'auto') { 'AUTO (FOLLOWS WINDOWS)' } else { $Mode.ToUpper() })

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

# ── 05 wallpaper + moving orrery ─────────────────────────────────────────────
Head 'WALLPAPER'
if (-not $Wallpaper) {
  Write-Host "  1  FLAT    the palette's ground colour: A black, B dark blue, C charcoal"
  Write-Host "  2  ORRERY  2D orrery, today's planet positions"
  Write-Host "  3  ENGINE  3D orrery (line drawing)"
  Write-Host "  4  MARK    the 3D ARM logo"
  Write-Host "  5  KEEP    leave your current wallpaper"
  do { $c = Ask 'Wallpaper 1 to 5' '1' } until ($c -in '1', '2', '3', '4', '5')
  $Wallpaper = @{ '1' = 'flat'; '2' = 'orrery'; '3' = 'engine'; '4' = 'mark'; '5' = 'keep' }[$c]
}
Line ' OK ' 'WALLPAPER' $Wallpaper.ToUpper()
if ($Wallpaper -notin 'flat', 'orrery', 'engine', 'mark') { $Moving = 'no' }
if (-not $Moving) {
  $what = @{ engine = 'the planets travel along the 3D orbits (time-lapse, 1 year = 4 min)'; orrery = 'the 2D orrery turns (time-lapse, 1 year = 4 min)'
            flat = 'a 2D orrery turns on the ground colour (time-lapse, 1 year = 4 min)'; mark = 'the 3D mark turns slowly' }[$Wallpaper]
  Write-Host "  The wallpaper can move on the main screen: $what." -ForegroundColor DarkGray
  Write-Host "  The other screens then show the ground colour$(if ($Wallpaper -ne 'mark') { ', and the ORBIT panel is left out (it shows the same thing)' })." -ForegroundColor DarkGray
  do { $c = (Ask 'Make it move? Y or N' 'N').ToUpper() } until ($c -in 'Y', 'N')
  $Moving = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'MOVING' $Moving.ToUpper()
if (-not $LockScreen) {
  Write-Host "  The lock screen (and the sign-in screen behind it) can show the orrery on the palette ground." -ForegroundColor DarkGray
  do { $c = (Ask 'Use the Orrery lock screen? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
  $LockScreen = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'LOCK SCREEN' $LockScreen.ToUpper()
if (-not $Icons) {
  Write-Host "  Orrery line icons for Desktop, Documents, Downloads, Pictures, Music, Videos, the desktop icons" -ForegroundColor DarkGray
  Write-Host "  (This PC, Recycle Bin, Network) and pinned browsers / File Explorer." -ForegroundColor DarkGray
  do { $c = (Ask 'Use the Orrery icons? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
  $Icons = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'ICONS' $Icons.ToUpper()
if (-not $Colors) {
  do { $c = (Ask 'Dark mode and a Windows accent colour from the palette? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
  $Colors = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'COLOURS' $Colors.ToUpper()
if (-not $Frames) {
  Write-Host "  Like the Linux desktop: a 1 px frame on every window (the accent on the focused one), standard title" -ForegroundColor DarkGray
  Write-Host "  bars in the palette, Windows Terminal opening centred, and Win + drag through AltSnap if installed." -ForegroundColor DarkGray
  do { $c = (Ask 'Use the Orrery window frames? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
  $Frames = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'FRAMES' $Frames.ToUpper()

# ── administrator parts ──────────────────────────────────────────────────────
Head 'ADMINISTRATOR'
if (-not $Admin) {
  Write-Host "  Two extras need administrator rights: Orrery drive icons, and a sharp (unblurred) sign-in screen." -ForegroundColor DarkGray
  Write-Host "  Windows will ask for permission with its own prompt." -ForegroundColor DarkGray
  do { $c = (Ask 'Include them? Y or N' 'N').ToUpper() } until ($c -in 'Y', 'N')
  $Admin = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
}
Line ' OK ' 'ADMIN PARTS' $Admin.ToUpper()

# ── 06 terminal ──────────────────────────────────────────────────────────────
if ($wt) {
  Head 'TERMINAL'
  if (-not $Terminal) {
    do { $c = (Ask 'Use the Orrery colours on every Terminal profile (cmd, PowerShell, WSL)? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
    $Terminal = @{ 'Y' = 'all'; 'N' = 'orrery' }[$c]
  }
  if (-not $Fastfetch) {
    do { $c = (Ask 'Show fastfetch when the Orrery terminal opens? Y or N' 'Y').ToUpper() } until ($c -in 'Y', 'N')
    $Fastfetch = @{ 'Y' = 'yes'; 'N' = 'no' }[$c]
  }
  Line ' OK ' 'PROFILES' $(if ($Terminal -eq 'all') { 'ALL' } else { 'ORRERY ONLY' })
  Line ' OK ' 'FASTFETCH' $Fastfetch.ToUpper()
}

# ── run ──────────────────────────────────────────────────────────────────────
$runArgs = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $Here 'install.ps1'),
          '-HostCode', $HostCode, '-Palette', $Palette, '-Mode', $Mode, '-Layout', $Layout, '-Wallpaper', $Wallpaper)
if ($Terminal) { $runArgs += '-Terminal', $Terminal }
if ($Fastfetch -eq 'no') { $runArgs += '-NoFastfetch' }
if ($Moving -eq 'yes') { $runArgs += '-Moving' }
if ($LockScreen -eq 'yes') { $runArgs += '-LockScreen' }
if ($Icons -eq 'yes') { $runArgs += '-Icons' }
if ($Colors -eq 'yes') { $runArgs += '-Colors' }
if ($Frames -eq 'yes') { $runArgs += '-Frames' }
if ($Admin -eq 'yes') { $runArgs += '-Admin' }
if ($DryRun) { Write-Host "`n  DRY RUN: powershell $($runArgs -join ' ')`n" -ForegroundColor Gray; exit 0 }
& powershell.exe @runArgs
exit $LASTEXITCODE
