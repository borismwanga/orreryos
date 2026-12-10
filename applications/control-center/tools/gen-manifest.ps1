# NOMAD: generate Config/apps.json for the Control Center.
# Paths are relative to the NOMAD root with forward slashes. Every target gets a SHA-256
# that the launcher re-checks before running it. Rerun this after adding or updating an app.
# Usage: powershell -File gen-manifest.ps1 -Root E:\
param([string]$Root = (Resolve-Path "$PSScriptRoot\..\..\..").Path)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path (Join-Path $Root 'Config\nomad.json'))) { throw "$Root is not a NOMAD root (Config\nomad.json missing)" }

$categories = @(
  @{ id='browser';    label='BROWSER' }
  @{ id='files';      label='FILE MANAGEMENT' }
  @{ id='productivity'; label='PRODUCTIVITY' }
  @{ id='media';      label='MEDIA' }
  @{ id='network';    label='NETWORK' }
  @{ id='system';     label='SYSTEM' }
  @{ id='security';   label='SECURITY' }
)

# id, name, category, description, notes, targets: platform|kind|path|requires(comma)[|entry]
# kind: run = start directly; package = open with the OS (dmg, PortableApps .paf.exe, installer)
# entry (Linux tar archives): program inside the archive; the Control Center unpacks to the host temp folder and runs it
$B = 'Apps/Browser/Chromium'; $O = 'Apps/Productivity/Obsidian'; $K = 'Apps/Security/KeePassXC'; $W = 'Apps/Network/Wireshark'
$apps = @(
  @{ id='chromium'; name='Chromium'; cat='browser'; desc='Web browser'; notes='Writes cache to the stick; use occasionally. Mac/Linux builds are ungoogled-chromium.'; t=@(
    "windows-x64|run|$B/Windows/ChromiumPortable/ChromiumPortable.exe|"
    "macos-arm64|package|$B/macOS/ungoogled-chromium_156.0.8078.79-1.1_arm64-macos.dmg|"
    "macos-x64|package|$B/macOS/ungoogled-chromium_156.0.8078.79-1.1_x86_64-macos.dmg|"
    "linux-x64|run|$B/Linux-x86_64/ungoogled-chromium-156.0.8078.79-1-x86_64.AppImage|"
    "linux-arm64|run|$B/Linux-arm64/ungoogled-chromium-156.0.8078.79-1-arm64.AppImage|") }
  @{ id='firefox'; name='Firefox'; cat='browser'; desc='Web browser (Mozilla)'; notes='Windows: PortableApps, profile kept on the stick. macOS: open the dmg. Linux: the Control Center unpacks it to the host temp folder and starts it.'; t=@(
    "windows-x64|run|Apps/Browser/Firefox/Windows/FirefoxPortable.exe|"
    "macos-arm64|package|Apps/Browser/Firefox/macOS/Firefox 160.0.dmg|"
    "macos-x64|package|Apps/Browser/Firefox/macOS/Firefox 160.0.dmg|"
    "linux-x64|run|Apps/Browser/Firefox/Linux-x86_64/firefox-160.0-x86_64.tar.xz||firefox/firefox"
    "linux-arm64|run|Apps/Browser/Firefox/Linux-arm64/firefox-160.0-aarch64.tar.xz||firefox/firefox") }
  @{ id='tor'; name='Tor Browser'; cat='browser'; desc='Anonymous browsing over Tor'; notes='Linux: unpacked to the host temp folder on launch. Browsing data stays in its own folder.'; t=@(
    "windows-x64|run|Apps/Browser/Tor-Browser/Windows/Browser/firefox.exe|"
    "macos-arm64|package|Apps/Browser/Tor-Browser/macOS/tor-browser-macos-16.0.1.dmg|"
    "macos-x64|package|Apps/Browser/Tor-Browser/macOS/tor-browser-macos-16.0.1.dmg|"
    "linux-x64|run|Apps/Browser/Tor-Browser/Linux-x86_64/tor-browser-linux-x86_64-16.0.1.tar.xz||tor-browser/Browser/start-tor-browser"
    "linux-arm64|run|Apps/Browser/Tor-Browser/Linux-arm64/tor-browser-linux-aarch64-16.0.1.tar.xz||tor-browser/Browser/start-tor-browser") }
  @{ id='7zip'; name='7-Zip'; cat='files'; desc='Archive manager'; t=@("windows-x64|run|Apps/File-Management/7-Zip/Windows/7zFM.exe|") }
  @{ id='everything'; name='Everything'; cat='files'; desc='Instant file search (host NTFS drives)'; t=@("windows-x64|run|Apps/File-Management/Everything/Windows/Everything.exe|") }
  @{ id='syncthing'; name='Syncthing'; cat='files'; desc='Peer-to-peer folder sync'; notes='Opens a console and a local web UI. Keep its database on the host.'; t=@("windows-x64|run|Apps/File-Management/Syncthing/Windows/syncthing-windows-amd64-v2.1.7/syncthing.exe|") }
  @{ id='sumatra'; name='SumatraPDF'; cat='productivity'; desc='PDF / ePub reader'; t=@("windows-x64|run|Apps/Productivity/SumatraPDF/Windows/SumatraPDF-3.6.1-64.exe|") }
  @{ id='obsidian'; name='Obsidian'; cat='productivity'; desc='Markdown knowledge base'; notes='Windows runs from the stick (unpacked from the installer); its settings go to %APPDATA%\obsidian on the host. macOS: open the dmg.'; t=@(
    "windows-x64|run|$O/Windows/Obsidian/Obsidian.exe|"
    "macos-arm64|package|$O/macOS/Obsidian-1.15.1.dmg|"
    "macos-x64|package|$O/macOS/Obsidian-1.15.1.dmg|"
    "linux-x64|run|$O/Linux-x86_64/Obsidian-1.15.1.AppImage|"
    "linux-arm64|run|$O/Linux-arm64/Obsidian-1.15.1-arm64.AppImage|") }
  @{ id='sharex'; name='ShareX'; cat='productivity'; desc='Screenshots and screen recording'; t=@("windows-x64|run|Apps/Productivity/ShareX/Windows/ShareX.exe|") }
  @{ id='vscode'; name='VS Code'; cat='productivity'; desc='Code editor (portable mode)'; notes='Windows runs from the stick (keep extensions minimal). macOS: unzip the app. Linux: unpacked to the host temp folder on launch.'; t=@(
    "windows-x64|run|Apps/Productivity/VS-Code/Windows/Code.exe|"
    "macos-arm64|package|Apps/Productivity/VS-Code/macOS/VSCode-darwin-universal.zip|"
    "macos-x64|package|Apps/Productivity/VS-Code/macOS/VSCode-darwin-universal.zip|"
    "linux-x64|run|Apps/Productivity/VS-Code/Linux-x86_64/code-stable-x64-*.tar.gz||VSCode-linux-x64/code"
    "linux-arm64|run|Apps/Productivity/VS-Code/Linux-arm64/code-stable-arm64-*.tar.gz||VSCode-linux-arm64/code") }
  @{ id='libreoffice'; name='LibreOffice'; cat='productivity'; desc='Office suite (documents, sheets, slides)'; notes='Windows: official LibreOffice Portable. macOS: open the dmg. Linux: not included; in Debian Live use apt.'; t=@(
    "windows-x64|run|Apps/Productivity/LibreOffice/Windows/LibreOfficePortable.exe|"
    "macos-arm64|package|Apps/Productivity/LibreOffice/macOS/LibreOffice_26.2.7_MacOS_aarch64.dmg|"
    "macos-x64|package|Apps/Productivity/LibreOffice/macOS/LibreOffice_26.2.7_MacOS_x86-64.dmg|") }
  @{ id='audacity'; name='Audacity'; cat='media'; desc='Audio recording and editing'; t=@(
    "windows-x64|run|Apps/Media/Audacity/Windows/Audacity-4.0.2-x86_64/bin/Audacity4.exe|"
    "macos-arm64|package|Apps/Media/Audacity/macOS/audacity-macOS-4.0.2-universal.dmg|"
    "macos-x64|package|Apps/Media/Audacity/macOS/audacity-macOS-4.0.2-universal.dmg|"
    "linux-x64|run|Apps/Media/Audacity/Linux-x86_64/audacity-linux-4.0.2-x86_64.AppImage|"
    "linux-arm64|run|Apps/Media/Audacity/Linux-arm64/audacity-linux-4.0.2-aarch64.AppImage|") }
  @{ id='gimp'; name='GIMP'; cat='media'; desc='Image editor'; notes='Windows is PortableApps GIMP 3.2.6; macOS/Linux are GIMP 3.2.8.'; t=@(
    "windows-x64|run|Apps/Media/GIMP/Windows/GIMPPortable.exe|"
    "macos-arm64|package|Apps/Media/GIMP/macOS/gimp-3.2.8-arm64.dmg|"
    "macos-x64|package|Apps/Media/GIMP/macOS/gimp-3.2.8-x86_64.dmg|"
    "linux-x64|run|Apps/Media/GIMP/Linux-x86_64/GIMP-3.2.8-x86_64.AppImage|"
    "linux-arm64|run|Apps/Media/GIMP/Linux-arm64/GIMP-3.2.8-aarch64.AppImage|") }
  @{ id='vlc'; name='VLC'; cat='media'; desc='Media player'; t=@("windows-x64|run|Apps/Media/VLC/Windows/vlc-3.0.24/vlc.exe|") }
  @{ id='putty'; name='PuTTY'; cat='network'; desc='SSH / serial terminal'; t=@("windows-x64|run|Apps/Network/PuTTY/Windows/PUTTY.EXE|") }
  @{ id='winscp'; name='WinSCP'; cat='network'; desc='SFTP / SCP file transfer'; t=@("windows-x64|run|Apps/Network/WinSCP/Windows/WinSCP.exe|") }
  @{ id='wireshark'; name='Wireshark'; cat='network'; desc='Packet analyser'; notes='Opening capture files works anywhere. Live capture needs Npcap (Windows) or ChmodBPF (macOS) installed on the host.'; t=@(
    "windows-x64|run|$W/Windows/WiresharkPortable64/WiresharkPortable64.exe|npcap"
    "macos-arm64|package|$W/macOS/Wireshark 4.6.9.dmg|admin"
    "macos-x64|package|$W/macOS/Wireshark 4.6.9.dmg|admin") }
  @{ id='angryip'; name='Angry IP Scanner'; cat='network'; desc='Network / port scanner'; t=@("windows-x64|run|Apps/Network/Angry-IP-Scanner/Windows/ipscan-3.12.1-win.exe|java") }
  @{ id='terminal'; name='Terminal'; cat='system'; desc='Windows Terminal (Windows) / Ghostty (macOS)'; notes='Windows Terminal runs in portable mode. Ghostty publishes no checksum: on the Mac check it with spctl -a -vv. Linux: use the system terminal.'; t=@(
    "windows-x64|run|Apps/System/Terminal/Windows/terminal-1.25.3131.0/WindowsTerminal.exe|"
    "macos-arm64|package|Apps/System/Terminal/macOS/Ghostty.dmg|"
    "macos-x64|package|Apps/System/Terminal/macOS/Ghostty.dmg|") }
  @{ id='procexp'; name='Process Explorer'; cat='system'; desc='Advanced task manager'; t=@("windows-x64|run|Apps/System/Process-Explorer/Windows/procexp64.exe|") }
  @{ id='usbdeview'; name='USBDeview'; cat='system'; desc='USB device history'; t=@("windows-x64|run|Apps/System/USBDeview/Windows/USBDeview.exe|") }
  @{ id='crystaldiskinfo'; name='CrystalDiskInfo'; cat='system'; desc='Drive health (SMART)'; t=@("windows-x64|run|Apps/System/CrystalDiskInfo/Windows/DiskInfo64.exe|admin") }
  @{ id='rufus'; name='Rufus'; cat='system'; desc='Bootable USB creator'; notes='DANGER: formats drives. Never select the NOMAD stick.'; t=@("windows-x64|run|Apps/System/Rufus/Windows/rufus-4.15p.exe|admin") }
  @{ id='keepassxc'; name='KeePassXC'; cat='security'; desc='Password manager'; t=@(
    "windows-x64|run|$K/Windows/KeePassXC-2.8.0-x64/KeePassXC.exe|"
    "macos-arm64|package|$K/macOS/KeePassXC-2.8.0-1-arm64.dmg|"
    "macos-x64|package|$K/macOS/KeePassXC-2.8.0-1-x86_64.dmg|"
    "linux-x64|run|$K/Linux-x86_64/KeePassXC-2.8.0-1-x86_64.AppImage|"
    "linux-arm64|run|$K/Linux-arm64/KeePassXC-2.8.0-1-aarch64.AppImage|") }
)

# AI engines (llama.cpp): id|platform|role|accel|path. Roles: server (Control Center), cli (terminal), package (ai.sh unpacks).
$engines = @(
  'llama-server-cpu|windows-x64|server|cpu|Apps/AI/llama.cpp/Windows/llama-server.exe'
  'llama-server-vulkan|windows-x64|server|vulkan|Apps/AI/llama.cpp/Windows-Vulkan/llama-server.exe'
  'llama-cli-cpu|windows-x64|cli|cpu|Apps/AI/llama.cpp/Windows/llama-cli.exe'
  'llama-cli-vulkan|windows-x64|cli|vulkan|Apps/AI/llama.cpp/Windows-Vulkan/llama-cli.exe'
  'llama-pkg-macos-arm64|macos-arm64|package|metal|Apps/AI/llama.cpp/macOS/llama-*-bin-macos-arm64.tar.gz'
  'llama-pkg-macos-x64|macos-x64|package|cpu|Apps/AI/llama.cpp/macOS/llama-*-bin-macos-x64.tar.gz'
  'llama-pkg-linux-x64|linux-x64|package|cpu|Apps/AI/llama.cpp/Linux-x86_64/llama-*-bin-ubuntu-x64.tar.gz'
  'llama-pkg-linux-arm64|linux-arm64|package|cpu|Apps/AI/llama.cpp/Linux-arm64/llama-*-bin-ubuntu-arm64.tar.gz'
)
# Models: id|name|license|path|sha256 (sha256 from the publisher, verified at install; re-hashing 1.7 GB here is slow)
$models = @(
  'qwen3-1.7b|Qwen3 1.7B Q8_0|apache-2.0|Apps/AI/Models/Qwen3-1.7B-Q8_0.gguf|061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
)

$hashCache = @{}
function Resolve-Rel([string]$rel, [string]$owner) {
  $full = Join-Path $Root ($rel -replace '/', '\')
  if ($rel -match '\*') {   # versioned file names, e.g. code-stable-x64-<build>.tar.gz
    $hit = Get-ChildItem -Path $full -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if (-not $hit) { throw "missing target for ${owner}: $rel" }
    $full = $hit.FullName; $rel = $full.Substring((Join-Path $Root '').Length) -replace '\\', '/'
  }
  if (-not (Test-Path -LiteralPath $full)) { throw "missing target for ${owner}: $rel" }
  if (-not $hashCache[$rel]) { $hashCache[$rel] = (Get-FileHash -LiteralPath $full -Algorithm SHA256).Hash.ToLower() }
  return @{ rel = $rel; sha = $hashCache[$rel] }
}

$outApps = foreach ($a in $apps) {
  $targets = foreach ($line in $a.t) {
    $p, $kind, $rel, $req, $entry = $line -split '\|'
    $r = Resolve-Rel $rel $a.id
    $t = [ordered]@{ platform=$p; kind=$kind; path=$r.rel; sha256=$r.sha }
    if ($entry) { $t.entry = $entry }
    $t.requires = @($req -split ',' | Where-Object { $_ })
    $t
  }
  [ordered]@{ id=$a.id; name=$a.name; category=$a.cat; description=$a.desc; notes="$($a.notes)"; targets=@($targets) }
}
$outEngines = foreach ($line in $engines) {
  $id, $p, $role, $accel, $rel = $line -split '\|'
  $r = Resolve-Rel $rel $id
  [ordered]@{ id=$id; platform=$p; role=$role; accel=$accel; path=$r.rel; sha256=$r.sha }
}
$outModels = foreach ($line in $models) {
  $id, $name, $lic, $rel, $sha = $line -split '\|'
  $full = Join-Path $Root ($rel -replace '/', '\')
  if (-not (Test-Path -LiteralPath $full)) { throw "missing model ${id}: $rel" }
  [ordered]@{ id=$id; name=$name; path=$rel; sha256=$sha; size=(Get-Item -LiteralPath $full).Length; license=$lic }
}

$manifest = [ordered]@{ schema=1; generated=(Get-Date -Format 'yyyy-MM-dd'); categories=$categories; apps=@($outApps); engines=@($outEngines); models=@($outModels) }
$json = $manifest | ConvertTo-Json -Depth 6
[IO.File]::WriteAllText((Join-Path $Root 'Config\apps.json'), $json, (New-Object Text.UTF8Encoding $false))
"wrote Config\apps.json: $($apps.Count) apps, $(@($outEngines).Count) engines, $(@($outModels).Count) models, $($hashCache.Count) hashed files"
