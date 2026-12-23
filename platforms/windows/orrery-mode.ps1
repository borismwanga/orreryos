<#
.SYNOPSIS
  Orrery light mode on Windows (V1.1, D19): show the panels, wallpapers and lock screen in dark or light.

.DESCRIPTION
  install.ps1 copies this script to %USERPROFILE%\.config\orrery\ with mode.json beside it (which files belong to
  each mode) and runs it once. With -Mode auto, the Rainmeter skin Orrery\Mode runs it again whenever Windows' app
  mode (Settings > Personalisation > Colours) changes. It:
    - copies @Resources\Palette-<mode>.inc over Palette.inc and writes Mode.inc (what the Mode skin compares with)
    - sets each screen's wallpaper and the lock screen to that mode's image
    - points the Orrery icons (folders, desktop icons, Explorer's sidebar, pinned shortcuts) at that mode's icons
    - refreshes every Orrery skin
  Windows Terminal, the window frames and new terminal windows (starship, fastfetch) follow the mode by themselves.

  orrery-mode.ps1            the mode install.ps1 chose (auto: Windows' app mode)
  orrery-mode.ps1 -Mode light
  orrery-mode.ps1 -Motion    only reduced motion: Motion.inc from Windows' Animation effects, the moving skins
                             refreshed if it changed (the Mode skin asks at load and every 5 min)
#>
param([ValidateSet('', 'dark', 'light')] [string] $Mode = '', [switch] $Motion)

$State = Split-Path -Parent $MyInvocation.MyCommand.Path
$cfg = Get-Content (Join-Path $State 'mode.json') -Raw | ConvertFrom-Json

# ── reduced motion: Settings → Accessibility → Visual effects → Animation effects (SPI_GETCLIENTAREAANIMATION) ──
Add-Type -Namespace OrreryMode -Name Spi -MemberDefinition '[DllImport("user32.dll")] public static extern bool SystemParametersInfo(int a, int b, ref bool c, int d);'
$anim = $true; [void][OrreryMode.Spi]::SystemParametersInfo(0x1042, 0, [ref]$anim, 0)
$motionInc = Join-Path $cfg.skins '@Resources\Motion.inc'
$still = if ($anim) { 0 } else { 1 }
$was = if (Test-Path $motionInc) { (Get-Content $motionInc | Select-String '^Still=(\d)').Matches.Groups[1].Value } else { '' }
# the moving skins' update rates (ms) come with it: -1 draws them once, so a still wallpaper costs nothing
$rates = if ($still) { '-1', '-1', '-1' } else { '100', '160', '250' }
if ("$was" -ne "$still") {
  [IO.File]::WriteAllText($motionInc, "[Variables]`r`nStill=$still`r`nRate3D=$($rates[0])`r`nRateTurn=$($rates[1])`r`nRateBackdrop=$($rates[2])`r`n", [Text.Encoding]::Unicode)
}
if ($Motion) {
  if ("$was" -ne "$still" -and (Get-Process Rainmeter -ErrorAction SilentlyContinue)) {
    foreach ($c in 'Orrery\Moving3D', 'Orrery\MarkTurn', 'Orrery\Backdrop') { & $cfg.rainmeter '!Refresh' $c }
  }
  Write-Output "orrery motion: $(if ($still) { 'reduced' } else { 'on' })"
  return
}
# $Mode only takes dark or light: the mode to show goes in $now
$now = if ($Mode) { $Mode } else { $cfg.mode }
if ($now -eq 'auto') {
  # Windows' default (no value yet) is light
  $v = (Get-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize' -ErrorAction SilentlyContinue).AppsUseLightTheme
  $now = if ($v -eq 0) { 'dark' } else { 'light' }
}

# ── Rainmeter: palette and the Mode skin's record ───────────────────────────
$res = Join-Path $cfg.skins '@Resources'
Copy-Item (Join-Path $res "Palette-$now.inc") (Join-Path $res 'Palette.inc') -Force
[IO.File]::WriteAllText((Join-Path $res 'Mode.inc'),
  "[Variables]`r`nIsLight=$(if ($now -eq 'light') { 1 } else { 0 })`r`nModeScript=$($MyInvocation.MyCommand.Path)`r`n", [Text.Encoding]::Unicode)

# ── wallpapers: one image per screen (Windows' IDesktopWallpaper), or one for all ───────────────────
if ($cfg.wallpapers) {
  Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)] public struct OrreryModeRect { public int Left, Top, Right, Bottom; }
[ComImport, Guid("B92B56A9-8B55-4E14-9A89-0199BBB6F93B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IOrreryModeWallpaper {
  void SetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID, [MarshalAs(UnmanagedType.LPWStr)] string wallpaper);
  [return: MarshalAs(UnmanagedType.LPWStr)] string GetWallpaper([MarshalAs(UnmanagedType.LPWStr)] string monitorID);
  [return: MarshalAs(UnmanagedType.LPWStr)] string GetMonitorDevicePathAt(uint index);
  uint GetMonitorDevicePathCount();
  OrreryModeRect GetMonitorRECT([MarshalAs(UnmanagedType.LPWStr)] string monitorID);
  void SetBackgroundColor(uint color);
  uint GetBackgroundColor();
  void SetPosition(int position);
}
public static class OrreryModeWallpaper {
  public static void Set(string id, string path) {
    var w = (IOrreryModeWallpaper)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("C2CF3110-460E-4fc1-B9D0-8A1C0C9CC4BD")));
    w.SetPosition(4); w.SetWallpaper(id, path);   // 4 = fill
  }
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int SystemParametersInfo(int a, int b, string c, int d);
}
'@ -ErrorAction SilentlyContinue
  foreach ($w in @($cfg.wallpapers)) {
    $file = $w.$now
    if (-not $file -or -not (Test-Path $file)) { continue }
    if ($w.id -eq '*') { [void][OrreryModeWallpaper]::SystemParametersInfo(0x14, 0, $file, 3) }   # every screen
    else { try { [OrreryModeWallpaper]::Set($w.id, $file) } catch { } }                         # a screen that is gone
  }
}

# ── lock screen (per-user WinRT API) ─────────────────────────────────────────
if ($cfg.lock -and $cfg.lock.$now -and (Test-Path $cfg.lock.$now)) {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  [void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
  [void][Windows.System.UserProfile.LockScreen, Windows.System.UserProfile, ContentType = WindowsRuntime]
  $await = {
    param($op, [Type] $type)
    $m = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
      $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and
      $_.GetParameters()[0].ParameterType.Name -eq $(if ($type) { 'IAsyncOperation`1' } else { 'IAsyncAction' }) } | Select-Object -First 1
    if ($type) { $m = $m.MakeGenericMethod($type) }
    $t = $m.Invoke($null, @($op)); [void]$t.Wait(-1); if ($type) { $t.Result }
  }
  try {
    $f = & $await ([Windows.Storage.StorageFile]::GetFileFromPathAsync($cfg.lock.$now)) ([Windows.Storage.StorageFile])
    & $await ([Windows.System.UserProfile.LockScreen]::SetImageFileAsync($f)) $null
  } catch { }
}

# ── icons: every reference to the other mode's icon folder now names this mode's ─────────────────────
if ($cfg.icons) {
  $from = if ($now -eq 'light') { $cfg.icons.dark } else { $cfg.icons.light }
  $to = $cfg.icons.$now
  $swap = { param([string] $v) if ($v -and $v.StartsWith($from, [StringComparison]::OrdinalIgnoreCase)) { $to + $v.Substring($from.Length) } else { $null } }
  foreach ($ini in @($cfg.icons.ini)) {
    if (-not (Test-Path $ini)) { continue }
    $bytes = [IO.File]::ReadAllBytes($ini)
    $enc = if ($bytes.Length -ge 2 -and $bytes[0] -eq 0xFF -and $bytes[1] -eq 0xFE) { [Text.Encoding]::Unicode } else { [Text.Encoding]::Default }
    $text = $enc.GetString($bytes).TrimStart([char]0xFEFF)
    $new = [regex]::Replace($text, '(?m)^(\s*IconResource=)(.*)$', { param($m) $s = & $swap $m.Groups[2].Value; if ($s) { $m.Groups[1].Value + $s } else { $m.Value } })
    if ($new -ne $text) {
      $item = Get-Item $ini -Force; $attr = $item.Attributes; $item.Attributes = 'Normal'
      [IO.File]::WriteAllText($ini, $new, $enc)
      (Get-Item $ini -Force).Attributes = $attr
    }
  }
  foreach ($key in @($cfg.icons.keys)) {
    if (-not (Test-Path $key)) { continue }
    $p = Get-ItemProperty $key
    foreach ($prop in $p.psobject.Properties | Where-Object { $_.Name -notlike 'PS*' }) {
      $s = & $swap ([string]$prop.Value); if ($s) { Set-ItemProperty $key -Name $prop.Name -Value $s }
    }
  }
  $wsh = New-Object -ComObject WScript.Shell
  foreach ($lnk in @($cfg.icons.links)) {
    if (-not (Test-Path $lnk)) { continue }
    $l = $wsh.CreateShortcut($lnk); $s = & $swap $l.IconLocation
    if ($s) { $l.IconLocation = $s; $l.Save() }
  }
  # Explorer reloads icons (they live under new paths, so nothing stale comes back from its cache)
  & "$env:SystemRoot\System32\ie4uinit.exe" -show
  Add-Type -Namespace OrreryMode -Name Shell -MemberDefinition '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int e, int f, IntPtr a, IntPtr b);'
  [OrreryMode.Shell]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
}

# ── panels ───────────────────────────────────────────────────────────────────
if ($cfg.rainmeter -and (Test-Path $cfg.rainmeter) -and (Get-Process Rainmeter -ErrorAction SilentlyContinue)) {
  & $cfg.rainmeter '!Refresh' '*'
}
Write-Output "orrery mode: $now"
