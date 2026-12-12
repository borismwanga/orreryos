<#
.SYNOPSIS
  The Orrery parts that need administrator rights. Started by install.ps1 -Admin (Windows shows a UAC prompt)
  and by uninstall.ps1 with -Restore. Run it directly only from an elevated PowerShell.
  - drive icons for local fixed drives (HKLM ...\Explorer\DriveIcons)
  - sign-in screen without the acrylic blur, so the Orrery lock image stays sharp (HKLM policy)
  What existed before is recorded in <State>\admin.json; -Restore puts it back.
#>
param(
  [ValidateSet('a', 'b', 'c')] [string] $Palette = 'a',
  [Parameter(Mandatory)] [string] $State,
  [switch] $Restore
)
$ErrorActionPreference = 'Stop'
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Repo = (Resolve-Path (Join-Path $Here '..\..')).Path
$Record = Join-Path $State 'admin.json'
$Drives = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Explorer\DriveIcons'
$Policy = 'HKLM:\SOFTWARE\Policies\Microsoft\Windows\System'

$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $admin) { Write-Host 'admin.ps1 needs an elevated PowerShell.'; exit 2 }

if ($Restore) {
  if (-not (Test-Path $Record)) { exit 0 }
  $rec = Get-Content $Record -Raw | ConvertFrom-Json
  foreach ($d in $rec.drives.psobject.Properties) {
    $key = "$Drives\$($d.Name)\DefaultIcon"
    if ($d.Value.existed) { Set-ItemProperty $key -Name '(default)' -Value $d.Value.value }
    else { Remove-Item "$Drives\$($d.Name)" -Recurse -Force -ErrorAction SilentlyContinue }
  }
  if ($null -eq $rec.acrylic) { Remove-ItemProperty $Policy -Name DisableAcrylicBackgroundOnLogon -ErrorAction SilentlyContinue }
  else { Set-ItemProperty $Policy -Name DisableAcrylicBackgroundOnLogon -Value $rec.acrylic -Type DWord }
  Remove-Item $Record -Force
  & "$env:SystemRoot\System32\ie4uinit.exe" -show
  exit 0
}

$rec = if (Test-Path $Record) { Get-Content $Record -Raw | ConvertFrom-Json } else { $null }
$first = -not $rec
$out = @{ drives = @{}; acrylic = $null }
if (-not $first) {
  foreach ($d in $rec.drives.psobject.Properties) { $out.drives[$d.Name] = @{ existed = $d.Value.existed; value = $d.Value.value } }
  $out.acrylic = $rec.acrylic
}

# drive icons
# new file name on every run: Explorer caches icons by path
Get-ChildItem $State -Filter 'drive*.ico' | Remove-Item -Force
$ico = Join-Path $State ("drive-$Palette-" + (Get-Date).ToString('yyyyMMddHHmmss') + '.ico')
Copy-Item (Join-Path $Repo "assets\icons\ico\$Palette\drive.ico") $ico -Force
foreach ($disk in Get-CimInstance Win32_LogicalDisk -Filter 'DriveType=3') {
  $letter = $disk.DeviceID.TrimEnd(':')
  $key = "$Drives\$letter\DefaultIcon"
  if ($first) {
    $existed = Test-Path $key
    $out.drives[$letter] = @{ existed = $existed; value = $(if ($existed) { (Get-ItemProperty $key).'(default)' } else { $null }) }
  }
  New-Item $key -Force | Out-Null
  Set-ItemProperty $key -Name '(default)' -Value "$ico,0"
}

# sign-in screen: no acrylic blur over the lock image
New-Item $Policy -Force | Out-Null
if ($first) { $p = Get-ItemProperty $Policy; $out.acrylic = $(if ($p.psobject.Properties['DisableAcrylicBackgroundOnLogon']) { $p.DisableAcrylicBackgroundOnLogon } else { $null }) }
Set-ItemProperty $Policy -Name DisableAcrylicBackgroundOnLogon -Value 1 -Type DWord

[IO.File]::WriteAllText($Record, ($out | ConvertTo-Json -Depth 5), (New-Object System.Text.UTF8Encoding($false)))
& "$env:SystemRoot\System32\ie4uinit.exe" -show
exit 0
