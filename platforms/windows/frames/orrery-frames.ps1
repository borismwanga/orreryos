<#
  Orrery frames (Windows 11): the 1 px window frame in the palette, like the Linux decoration.
  The focused window's border takes the accent, every other window the line colour; standard title bars take the
  palette ground and text colour (apps that draw their own title bar keep it, but still get the frame).
  Windows' own API only (DwmSetWindowAttribute: DWMWA_BORDER_COLOR 34, CAPTION_COLOR 35, TEXT_COLOR 36), driven
  by window events (focus change, window shown), so it idles between them. Started at sign-in by frames.ps1.

  orrery-frames.ps1 -Active 7DABCA -Inactive 2C3237 -Caption 121518 -Text E0E0E0
  orrery-frames.ps1 ... -LightActive 2C6690 -LightInactive D0D5D9 -LightCaption F1F3F4 -LightText 1B1D1F -Mode auto
      light mode (V1.1, D19): auto follows Windows' app mode and repaints every window when it changes
  orrery-frames.ps1 -Reset          give every window its default colours back (used by uninstall)
#>
param(
  [string] $Active = 'FFFFFF', [string] $Inactive = '2A2A2A', [string] $Caption = '', [string] $Text = '',
  [string] $LightActive = '', [string] $LightInactive = '', [string] $LightCaption = '', [string] $LightText = '',
  [ValidateSet('auto', 'dark', 'light')] [string] $Mode = 'dark',
  [switch] $Reset
)

Add-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class OrreryFrames {
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
    delegate void WinEventProc(IntPtr hook, uint ev, IntPtr hwnd, int idObject, int idChild, uint thread, uint time);
    [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr mod, WinEventProc proc, uint pid, uint tid, uint flags);
    delegate bool EnumProc(IntPtr hwnd, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);

    const int BORDER = 34, CAPTION = 35, TEXT = 36;
    const int DEFAULT = unchecked((int)0xFFFFFFFF);   // DWMWA_COLOR_DEFAULT
    static int active, inactive, caption = -1, text = -1;
    static int[] dark, light;                        // active, inactive, caption, text per mode
    static string mode = "dark";
    static IntPtr last = IntPtr.Zero;
    static WinEventProc keep;                        // the hook's delegate must stay alive

    // top-level, visible, a real window (caption or resizable frame), not a tool window
    static bool Framed(IntPtr h) {
        if (h == IntPtr.Zero || !IsWindowVisible(h) || GetAncestor(h, 2) != h) return false;
        if ((GetWindowLong(h, -20) & 0x80) != 0) return false;                 // WS_EX_TOOLWINDOW
        int style = GetWindowLong(h, -16);
        return (style & 0x00C00000) == 0x00C00000 || (style & 0x00040000) != 0; // WS_CAPTION or WS_THICKFRAME
    }

    static void Paint(IntPtr h, bool focused) {
        int b = focused ? active : inactive;
        DwmSetWindowAttribute(h, BORDER, ref b, 4);
        if (caption >= 0) { int c = caption; DwmSetWindowAttribute(h, CAPTION, ref c, 4); }
        if (text >= 0) { int t = text; DwmSetWindowAttribute(h, TEXT, ref t, 4); }
    }

    // the colours for the mode now: Windows' app mode when auto (no value = light, Windows' default)
    static void Pick() {
        bool isLight = mode == "light";
        if (mode == "auto") {
            object v = Microsoft.Win32.Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1);
            isLight = !(v is int) || (int)v != 0;
        }
        int[] s = isLight && light != null ? light : dark;
        active = s[0]; inactive = s[1]; caption = s[2]; text = s[3];
    }

    static void PaintAll() {
        IntPtr fg = GetForegroundWindow();
        EnumWindows((h, l) => { if (Framed(h)) Paint(h, h == fg); return true; }, IntPtr.Zero);
        last = fg;
    }

    public static void Run(int[] d, int[] l, string m) {
        dark = d; light = l; mode = m;
        Pick();
        PaintAll();
        // Windows announces a change of app mode as a general preference change (WM_SETTINGCHANGE "ImmersiveColorSet")
        if (mode == "auto") Microsoft.Win32.SystemEvents.UserPreferenceChanged += (s, e) => {
            if (e.Category == Microsoft.Win32.UserPreferenceCategory.General) { Pick(); PaintAll(); }
        };
        keep = (hook, ev, h, idObject, idChild, thread, time) => {
            if (idObject != 0) return;                                          // OBJID_WINDOW only
            h = GetAncestor(h, 2);
            if (!Framed(h)) return;
            if (ev == 3) {                                                      // EVENT_SYSTEM_FOREGROUND
                if (last != IntPtr.Zero && last != h && Framed(last)) Paint(last, false);
                Paint(h, true); last = h;
            } else {
                Paint(h, h == GetForegroundWindow());                           // EVENT_OBJECT_SHOW
            }
        };
        SetWinEventHook(3, 3, IntPtr.Zero, keep, 0, 0, 2);                      // WINEVENT_OUTOFCONTEXT
        SetWinEventHook(0x8002, 0x8002, IntPtr.Zero, keep, 0, 0, 2);
        System.Windows.Forms.Application.Run();                                 // message loop for the hooks
    }

    public static void Reset() {
        EnumWindows((h, l) => {
            if (Framed(h)) { int d = DEFAULT; DwmSetWindowAttribute(h, BORDER, ref d, 4); d = DEFAULT;
                DwmSetWindowAttribute(h, CAPTION, ref d, 4); d = DEFAULT; DwmSetWindowAttribute(h, TEXT, ref d, 4); }
            return true; }, IntPtr.Zero);
    }
}
'@

# 'RRGGBB' -> COLORREF (0x00BBGGRR); '' -> -1 (leave the app's own colour)
function ColorRef([string] $hex) {
  if (-not $hex) { return -1 }
  $hex = $hex.TrimStart('#')
  $r = [Convert]::ToInt32($hex.Substring(0, 2), 16); $g = [Convert]::ToInt32($hex.Substring(2, 2), 16); $b = [Convert]::ToInt32($hex.Substring(4, 2), 16)
  return ($b -shl 16) -bor ($g -shl 8) -bor $r
}

if ($Reset) { [OrreryFrames]::Reset(); return }

# one instance per session
$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\OrreryFrames', [ref] $created)
if (-not $created) { return }
$dark = [int[]]@((ColorRef $Active), (ColorRef $Inactive), (ColorRef $Caption), (ColorRef $Text))
$light = if ($LightActive) { [int[]]@((ColorRef $LightActive), (ColorRef $LightInactive), (ColorRef $LightCaption), (ColorRef $LightText)) } else { $null }
[OrreryFrames]::Run($dark, $light, $Mode)
