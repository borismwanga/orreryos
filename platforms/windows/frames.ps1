<#
.SYNOPSIS
  Orrery window behaviour on Windows 11, like the Linux desktop (user level, reversible).

.DESCRIPTION
  - Frames: a 1 px frame in the palette on every window (accent on the focused one, line colour on the others),
    standard title bars in the palette ground. A small helper (frames\orrery-frames.ps1) started at sign-in.
  - Windows Terminal opens centred at about 62 % x 65 % of the main screen (like kitty on Linux).
  - Win + drag moves windows, Win + right-drag resizes them, through AltSnap if it is installed
    (winget install AltSnap.AltSnap); this script only configures it, it never installs it.
  Previous values are kept in %USERPROFILE%\.config\orrery\frames.json; -Uninstall puts them back.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File frames.ps1                 # palette from the last install.ps1
  powershell -ExecutionPolicy Bypass -File frames.ps1 -Palette c
  powershell -ExecutionPolicy Bypass -File frames.ps1 -Uninstall
#>
[CmdletBinding()]
param(
  [ValidateSet('a', 'b', 'c')] [string] $Palette,
  # light mode (D19): auto follows Windows' app mode; by default the mode install.ps1 recorded
  [ValidateSet('', 'auto', 'dark', 'light')] [string] $Mode = '',
  [switch] $NoTerminal,      # leave Windows Terminal's size and position alone
  [switch] $NoAltSnap,       # leave AltSnap alone
  [switch] $Uninstall
)
$ErrorActionPreference = 'Stop'
function Say($msg) { Write-Host "  ──  $msg" -ForegroundColor Gray }
function Ok($msg)  { Write-Host "  OK  $msg" -ForegroundColor White }

$Here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$Repo   = (Resolve-Path (Join-Path $Here '..\..')).Path
$State  = Join-Path $env:USERPROFILE '.config\orrery'
$Record = Join-Path $State 'frames.json'
$Helper = Join-Path $State 'orrery-frames.ps1'
$Launch = Join-Path ([Environment]::GetFolderPath('Startup')) 'Orrery Frames.vbs'
$WtFile = Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json'
$Utf8   = New-Object System.Text.UTF8Encoding($false)
New-Item -ItemType Directory -Force $State | Out-Null

$rec = @{}
if (Test-Path $Record) { (Get-Content $Record -Raw | ConvertFrom-Json).psobject.Properties | ForEach-Object { $rec[$_.Name] = $_.Value } }

function Stop-Helper {
  Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" |
    Where-Object { $_.CommandLine -like '*orrery-frames.ps1*' -and $_.CommandLine -notlike '*-Reset*' -and $_.ProcessId -ne $PID } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Read-Wt { if (Test-Path $WtFile) { try { return [IO.File]::ReadAllText($WtFile) | ConvertFrom-Json } catch { } } return $null }

function Find-AltSnap {
  @("$env:APPDATA\AltSnap\AltSnap.exe", "$env:LOCALAPPDATA\Programs\AltSnap\AltSnap.exe",
    "$env:ProgramFiles\AltSnap\AltSnap.exe", "${env:ProgramFiles(x86)}\AltSnap\AltSnap.exe") |
    Where-Object { Test-Path $_ } | Select-Object -First 1
}
function AltSnap-Ini($exe) {
  $portable = Join-Path (Split-Path $exe) 'AltSnap.ini'
  if (Test-Path $portable) { return $portable }
  return (Join-Path $env:APPDATA 'AltSnap\AltSnap.ini')
}
# set keys inside one [Section] of an ini file (adds them when missing)
function Set-Ini($path, $section, [hashtable] $values) {
  $lines = if (Test-Path $path) { [IO.File]::ReadAllLines($path) } else { @() }
  $out = New-Object System.Collections.Generic.List[string]; $in = $false; $done = @{}
  foreach ($l in $lines) {
    if ($l -match '^\[(.+)\]') {
      if ($in) { foreach ($k in $values.Keys) { if (-not $done[$k]) { $out.Add("$k=$($values[$k])"); $done[$k] = $true } } }
      $in = ($Matches[1] -eq $section)
    } elseif ($in -and $l -match '^([^=;]+)=') {
      $k = $Matches[1].Trim()
      if ($values.ContainsKey($k)) { $out.Add("$k=$($values[$k])"); $done[$k] = $true; continue }
    }
    $out.Add($l)
  }
  if (-not $in -and -not ($lines -match "^\[$section\]")) { $out.Add("[$section]") ; $in = $true }
  if ($in) { foreach ($k in $values.Keys) { if (-not $done[$k]) { $out.Add("$k=$($values[$k])") } } }
  [IO.File]::WriteAllLines($path, $out)
}

# ══ uninstall ═══════════════════════════════════════════════════════════════
if ($Uninstall) {
  Write-Host "`n// ORRERY.FRAMES — UNINSTALL" -ForegroundColor White
  Stop-Helper
  if (Test-Path $Helper) { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $Helper -Reset }
  Remove-Item $Launch, $Helper -Force -ErrorAction SilentlyContinue
  Ok "window frames back to Windows' own colours"
  if ($rec['wt']) {
    $cfg = Read-Wt
    if ($cfg) {
      foreach ($p in ([pscustomobject]$rec['wt']).psobject.Properties) {
        if ($p.Value -eq '__absent__') { $cfg.psobject.Properties.Remove($p.Name) }
        else { $cfg | Add-Member -NotePropertyName $p.Name -NotePropertyValue $p.Value -Force }
      }
      [IO.File]::WriteAllText($WtFile, ($cfg | ConvertTo-Json -Depth 32), $Utf8)
      Ok "Windows Terminal: size and position as before"
    }
  }
  if ($rec['altsnapIni'] -and (Test-Path (Join-Path $State 'backup\AltSnap.ini'))) {
    Copy-Item (Join-Path $State 'backup\AltSnap.ini') $rec['altsnapIni'] -Force
    Ok "AltSnap settings restored (restart AltSnap to apply)"
  }
  Remove-Item $Record -Force -ErrorAction SilentlyContinue
  return
}

# ══ install ═════════════════════════════════════════════════════════════════
if (-not $Palette) {
  $inst = Join-Path $State 'install.json'
  $Palette = if (Test-Path $inst) { (Get-Content $inst -Raw | ConvertFrom-Json).palette } else { 'a' }
  if (-not $Palette) { $Palette = 'a' }
}
$tokAll = Get-Content (Join-Path $Repo 'design-system\dist\tokens.json') -Raw | ConvertFrom-Json
$tok = $tokAll.palettes.$Palette; $tokL = $tokAll.palettesLight.$Palette
if (-not $Mode) {
  $inst = Join-Path $env:USERPROFILE '.config\orrery\install.json'
  $Mode = if (Test-Path $inst) { (Get-Content $inst -Raw | ConvertFrom-Json).mode } else { '' }
  if (-not $Mode) { $Mode = 'auto' }
}
$hex = { param($c) $c.TrimStart('#').ToUpper() }
Write-Host "`n// ORRERY.FRAMES — WINDOWS · PALETTE $($Palette.ToUpper())" -ForegroundColor White
Write-Host "────────────────────────────────────────" -ForegroundColor DarkGray

# 1. frames helper: copied, started now, and at every sign-in (hidden, through a tiny .vbs launcher)
Copy-Item (Join-Path $Here 'frames\orrery-frames.ps1') $Helper -Force
$args1 = "-Active $(& $hex $tok.accent) -Inactive $(& $hex $tok.line) -Caption $(& $hex $tok.bg) -Text $(& $hex $tok.text)" +
         " -LightActive $(& $hex $tokL.accent) -LightInactive $(& $hex $tokL.line) -LightCaption $(& $hex $tokL.bg) -LightText $(& $hex $tokL.text) -Mode $Mode"
$cmd = "powershell.exe -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File ""$Helper"" $args1"
# VBScript doubles the quotes inside a string; done apart, since PowerShell treats "" inside "…" as one quote
$vbsCmd = $cmd.Replace([string][char]34, [string][char]34 + [char]34)
$vbs = "' Orrery frames (platforms\windows\frames.ps1): window borders in the palette`r`n" +
       ('CreateObject("WScript.Shell").Run "{0}", 0, False' -f $vbsCmd) + "`r`n"
[IO.File]::WriteAllText($Launch, $vbs, (New-Object System.Text.UnicodeEncoding($false, $true)))
Stop-Helper
Start-Process wscript.exe -ArgumentList "`"$Launch`""
Ok "frames: 1 px, accent $($tok.accent) on the focused window, $($tok.line) on the others$(if ($Mode -eq 'auto') { ' (light versions in light mode)' }); starts at sign-in"

# 2. Windows Terminal: centred, ~62 % x 65 % of the main screen (OpenMono Nerd 10 pt: ~8 x 14.7 px per cell)
if (-not $NoTerminal) {
  $cfg = Read-Wt
  if (-not $cfg) { Say "Windows Terminal settings not found or not plain JSON: size and position unchanged" }
  else {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $b = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $g = [System.Drawing.Graphics]::FromHwnd([IntPtr]::Zero); $dpi = $g.DpiX; $g.Dispose()
    $w = $b.Width * 96 / $dpi; $h = $b.Height * 96 / $dpi
    $cols = [int][Math]::Floor($w * 0.62 / 8); $rows = [int][Math]::Floor(($h * 0.65 - 40) / 14.7)
    if (-not $rec['wt']) {
      $prev = [ordered]@{}
      foreach ($k in 'centerOnLaunch', 'initialCols', 'initialRows') { $prev[$k] = if ($cfg.psobject.Properties[$k]) { $cfg.$k } else { '__absent__' } }
      $rec['wt'] = $prev
    }
    foreach ($kv in @(@('centerOnLaunch', $true), @('initialCols', $cols), @('initialRows', $rows))) {
      $cfg | Add-Member -NotePropertyName $kv[0] -NotePropertyValue $kv[1] -Force
    }
    [IO.File]::WriteAllText($WtFile, ($cfg | ConvertTo-Json -Depth 32), $Utf8)
    Ok "Windows Terminal: opens centred, $cols x $rows (main screen $([int]$w) x $([int]$h))"
  }
}

# 3. AltSnap: Win + drag to move, Win + right-drag to resize (only configured, never installed)
if (-not $NoAltSnap) {
  $exe = Find-AltSnap
  if (-not $exe) {
    Say "for Win + drag (move) and Win + right-drag (resize): winget install AltSnap.AltSnap, then run frames.ps1 again"
  } else {
    $ini = AltSnap-Ini $exe
    $bak = Join-Path $State 'backup\AltSnap.ini'
    if (-not $rec['altsnapIni']) {
      New-Item -ItemType Directory -Force (Split-Path $bak) | Out-Null
      if (Test-Path $ini) { Copy-Item $ini $bak -Force }
      $rec['altsnapIni'] = $ini
    }
    Set-Ini $ini 'Input' @{ Hotkeys = '5B 5C'; LMB = 'Move'; RMB = 'Resize' }   # 5B 5C = left / right Windows key
    Get-Process AltSnap -ErrorAction SilentlyContinue | Stop-Process -Force
    Start-Process $exe
    Ok "AltSnap: Win + drag moves, Win + right-drag resizes"
  }
}

[IO.File]::WriteAllText($Record, ($rec | ConvertTo-Json -Depth 8), $Utf8)
Write-Host "`n// ORRERY.FRAMES — COMPLETE   undo: frames.ps1 -Uninstall" -ForegroundColor White
