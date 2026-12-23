<#
.SYNOPSIS
  Remove the Orrery OS desktop from Windows and restore what install.ps1 replaced.
  Rainmeter and Starship themselves stay installed (remove them with winget if you want).
#>
$ErrorActionPreference = 'Stop'
function Ok($msg) { Write-Host "  OK  $msg" -ForegroundColor White }

$State  = Join-Path $env:USERPROFILE '.config\orrery'
$Backup = Join-Path $State 'backup'
$Record = Join-Path $State 'install.json'
$Utf8   = New-Object System.Text.UTF8Encoding($false)
$rec = $null
if (Test-Path $Record) { $rec = Get-Content $Record -Raw | ConvertFrom-Json }

Write-Host "`n// ORRERY.UNINSTALL — WINDOWS" -ForegroundColor White
Write-Host "────────────────────────────────────────" -ForegroundColor DarkGray

# Rainmeter: back to the layout that was active before the first install
$Rainmeter = "$env:ProgramFiles\Rainmeter\Rainmeter.exe"
$rmData = Join-Path $env:APPDATA 'Rainmeter'
if (Test-Path (Join-Path $rmData 'Layouts\Orrery-Previous\Rainmeter.ini')) {
  if (Get-Process Rainmeter -ErrorAction SilentlyContinue) { Start-Process $Rainmeter -ArgumentList '!LoadLayout', 'Orrery-Previous'; Start-Sleep 2 }
  else { Copy-Item (Join-Path $rmData 'Layouts\Orrery-Previous\Rainmeter.ini') (Join-Path $rmData 'Rainmeter.ini') -Force }
}
Remove-Item (Join-Path $rmData 'Layouts\Orrery'), (Join-Path $rmData 'Layouts\Orrery-Previous') -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Rainmeter\Skins\Orrery') -Recurse -Force -ErrorAction SilentlyContinue
Ok "rainmeter skins removed, previous layout restored"

# Windows Terminal: remove the fragment, put the old default profile back
Remove-Item (Join-Path $env:LOCALAPPDATA 'Microsoft\Windows Terminal\Fragments\OrreryOS') -Recurse -Force -ErrorAction SilentlyContinue
$settings = Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json'
$orreryGuid = '{0f0b1c3a-5d2e-5b7a-9c1e-0a0a0a0a0a01}'
if (Test-Path $settings) {
  try { $cfg = [IO.File]::ReadAllText($settings) | ConvertFrom-Json } catch { $cfg = $null }
  if ($cfg -and $cfg.profiles -and $cfg.profiles -isnot [array]) {
    $cfg.profiles.list = @(@($cfg.profiles.list) | Where-Object { $_.guid -ne $orreryGuid })
    if ($rec -and $rec.wtDefaults -and $cfg.profiles.defaults) {
      foreach ($p in $rec.wtDefaults.psobject.Properties) {
        if ($p.Value -eq '__absent__') { $cfg.profiles.defaults.psobject.Properties.Remove($p.Name) }
        else { $cfg.profiles.defaults | Add-Member -NotePropertyName $p.Name -NotePropertyValue $p.Value -Force }
      }
    }
    if ($rec -and $rec.wtDefaultProfile -and $cfg.defaultProfile -eq $orreryGuid) { $cfg.defaultProfile = $rec.wtDefaultProfile }
    if ($rec -and $rec.wtTheme) {
      if ($rec.wtTheme -eq '__absent__') { $cfg.psobject.Properties.Remove('theme') } else { $cfg | Add-Member -NotePropertyName theme -NotePropertyValue $rec.wtTheme -Force }
    }
    [IO.File]::WriteAllText($settings, ($cfg | ConvertTo-Json -Depth 32), $Utf8)
  }
}
Ok "windows terminal: Orrery profile removed, your defaults and default profile restored"

# fastfetch: restore the user's own config if there was one
$ffCfg = Join-Path $env:USERPROFILE '.config\fastfetch\config.jsonc'
if (Test-Path (Join-Path $Backup 'fastfetch-config.jsonc')) { Copy-Item (Join-Path $Backup 'fastfetch-config.jsonc') $ffCfg -Force }
elseif ((Test-Path $ffCfg) -and (Select-String -Path $ffCfg -Pattern 'Orrery' -Quiet)) { Remove-Item $ffCfg }
Ok "fastfetch config restored"

# wallpaper
# OpenMono Nerd, installed for this user by install.ps1
if ($rec -and $rec.fonts) {
  $fontKey = 'HKCU:\Software\Microsoft\Windows NT\CurrentVersion\Fonts'
  foreach ($name in $rec.fonts) {
    $file = (Get-ItemProperty $fontKey -Name $name -ErrorAction SilentlyContinue).$name
    Remove-ItemProperty $fontKey -Name $name -ErrorAction SilentlyContinue
    if ($file) { Remove-Item $file -Force -ErrorAction SilentlyContinue }
  }
  Ok "font OpenMono Nerd removed (a running app may keep it until it restarts)"
}

if ($rec -and $rec.wallpaper) {
  $desk = 'HKCU:\Control Panel\Desktop'
  Set-ItemProperty $desk -Name WallpaperStyle -Value ([string]$rec.wallpaper.style)
  Set-ItemProperty $desk -Name TileWallpaper -Value ([string]$rec.wallpaper.tile)
  Add-Type -Namespace Orrery -Name Wall -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int SystemParametersInfo(int a, int b, string c, int d);'
  [void][Orrery.Wall]::SystemParametersInfo(0x14, 0, [string]$rec.wallpaper.path, 3)
  Ok "wallpaper restored"
}

# icons: original desktop.ini files, desktop-icon registry values and shortcut icons
if ($rec -and $rec.icons) {
  foreach ($f in $rec.icons.folders.psobject.Properties) {
    $ini = Join-Path $f.Value.path 'desktop.ini'
    if (Test-Path $ini) { (Get-Item $ini -Force).Attributes = 'Normal' }
    if ($f.Value.backup -and (Test-Path $f.Value.backup)) {
      [IO.File]::WriteAllBytes($ini, [IO.File]::ReadAllBytes($f.Value.backup)); (Get-Item $ini -Force).Attributes = 'Hidden, System'
    } elseif (Test-Path $ini) { Remove-Item $ini -Force }
  }
  foreach ($c in $rec.icons.clsid.psobject.Properties) {
    $key = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\CLSID\$($c.Name)\DefaultIcon"
    if (-not $c.Value.existed) { Remove-Item $key -Recurse -Force -ErrorAction SilentlyContinue; continue }
    foreach ($v in $c.Value.values.psobject.Properties) {
      if ($null -eq $v.Value) { Remove-ItemProperty $key -Name $v.Name -ErrorAction SilentlyContinue } else { Set-ItemProperty $key -Name $v.Name -Value $v.Value }
    }
  }
  if ($rec.knownIcons) {
    foreach ($g in $rec.knownIcons.psobject.Properties) {
      # only remove what install.ps1 created; a pre-existing user override is left alone
      if (-not $g.Value) { Remove-Item "HKCU:\Software\Classes\CLSID\$($g.Name)\DefaultIcon" -Recurse -Force -ErrorAction SilentlyContinue }
    }
  }
  $wsh = New-Object -ComObject WScript.Shell
  foreach ($p in $rec.icons.pins.psobject.Properties) {
    if (Test-Path $p.Name) { $l = $wsh.CreateShortcut($p.Name); $l.IconLocation = $p.Value; $l.Save() }
  }
  & "$env:SystemRoot\System32\ie4uinit.exe" -show
  Ok "icons restored"
}

# lock screen: back to the previous picture, or to Windows Spotlight
if ($rec -and $rec.lockscreen) {
  if ($rec.lockscreen.image -and (Test-Path $rec.lockscreen.image)) {
    Add-Type -AssemblyName System.Runtime.WindowsRuntime
    [void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
    [void][Windows.System.UserProfile.LockScreen, Windows.System.UserProfile, ContentType = WindowsRuntime]
    $asTask = { param($op, $t) $m = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq $(if ($t) { 'IAsyncOperation`1' } else { 'IAsyncAction' }) } | Select-Object -First 1
      if ($t) { $m = $m.MakeGenericMethod($t) }; $task = $m.Invoke($null, @($op)); [void]$task.Wait(-1); if ($t) { $task.Result } }
    $file = & $asTask ([Windows.Storage.StorageFile]::GetFileFromPathAsync($rec.lockscreen.image)) ([Windows.Storage.StorageFile])
    & $asTask ([Windows.System.UserProfile.LockScreen]::SetImageFileAsync($file)) $null
  }
  if ($rec.lockscreen.spotlight) {
    Set-ItemProperty 'HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager' -Name RotatingLockScreenEnabled -Value 1
    Write-Host "  ──  Windows Spotlight was on before: if the lock screen doesn't switch back, pick Spotlight in Settings > Personalization > Lock screen" -ForegroundColor Gray
  }
  Ok "lock screen restored"
}

# Windows colours: put back the recorded values (null = the value didn't exist)
if ($rec -and $rec.colors) {
  foreach ($p in $rec.colors.psobject.Properties) {
    $key, $name = $p.Name -split '\|', 2
    if ($null -eq $p.Value) { Remove-ItemProperty $key -Name $name -ErrorAction SilentlyContinue }
    elseif ($p.Value.bytes) { Set-ItemProperty $key -Name $name -Value ([Convert]::FromBase64String($p.Value.bytes)) -Type Binary }
    elseif ($p.Value -is [array]) { Set-ItemProperty $key -Name $name -Value ([byte[]]$p.Value) -Type Binary }
    else { Set-ItemProperty $key -Name $name -Value $p.Value }
  }
  Ok "windows colours restored (sign out and in if the taskbar keeps the old accent)"
}

# window frames, Terminal placement, AltSnap (frames.ps1 keeps its own record)
if (Test-Path (Join-Path $State 'frames.json')) {
  & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'frames.ps1') -Uninstall
}

# administrator parts: restore through an elevated helper (UAC prompt)
if (Test-Path (Join-Path $State 'admin.json')) {
  try {
    Start-Process powershell.exe -Verb RunAs -Wait -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File',
      (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) 'admin.ps1'), '-State', $State, '-Restore'
    Ok "drive icons and sign-in screen restored"
  } catch { Write-Host "  ──  administrator rights declined: run admin.ps1 -State `"$State`" -Restore from an elevated PowerShell later" -ForegroundColor Gray; return }
}

$sysJs = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..\..\web\apps\homepage\dist\system.js'
if (Test-Path $sysJs) { Remove-Item $sysJs -Force; Ok "browser homepage no longer follows this machine" }

Remove-Item $State -Recurse -Force
Ok "removed $State"
Write-Host "────────────────────────────────────────`n" -ForegroundColor DarkGray
