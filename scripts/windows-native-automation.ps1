param(
  [Parameter(Mandatory = $true)][string]$Action,
  [int]$ProcessId = 0,
  [string]$OutFile = "",
  [int]$X = 0,
  [int]$Y = 0
)

# Windows 原生窗口辅助工具：用 DWM 可见外框矩形精确截屏（含 titleBarOverlay 原生按钮），
# 并用 user32 真实鼠标事件点击原生三钮坐标。仅由 CI 或本地显式调用。
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public struct NativeRect {
    public int Left;
    public int Top;
    public int Right;
    public int Bottom;
}

public static class WinAuto {
    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out NativeRect lpRect);

    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out NativeRect pvAttribute, int cbAttribute);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    public static extern bool SetCursorPos(int X, int Y);

    [DllImport("user32.dll")]
    public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, IntPtr dwExtraInfo);
}
"@

$DWMWA_EXTENDED_FRAME_BOUNDS = 9
$SW_RESTORE = 9
$MOUSEEVENTF_LEFTDOWN = 0x0002
$MOUSEEVENTF_LEFTUP = 0x0004

function Get-MainHwnd {
    $deadline = (Get-Date).AddSeconds(15)
    while ((Get-Date) -lt $deadline) {
        $proc = Get-Process -Id $ProcessId -ErrorAction SilentlyContinue
        if ($null -ne $proc -and $proc.MainWindowHandle -ne [IntPtr]::Zero) {
            return $proc.MainWindowHandle
        }
        Start-Sleep -Milliseconds 250
    }
    throw "Main window handle not found for PID $ProcessId"
}

function Get-VisibleRect($hwnd) {
    $r = New-Object NativeRect
    $size = [System.Runtime.InteropServices.Marshal]::SizeOf([type][NativeRect])
    $hr = [WinAuto]::DwmGetWindowAttribute($hwnd, $DWMWA_EXTENDED_FRAME_BOUNDS, [ref]$r, $size)
    if ($hr -ne 0) {
        [void][WinAuto]::GetWindowRect($hwnd, [ref]$r)
    }
    return $r
}

switch ($Action) {
    "bounds" {
        $hwnd = Get-MainHwnd
        $r = Get-VisibleRect $hwnd
        [pscustomobject]@{
            left   = $r.Left
            top    = $r.Top
            right  = $r.Right
            bottom = $r.Bottom
            width  = ($r.Right - $r.Left)
            height = ($r.Bottom - $r.Top)
        } | ConvertTo-Json -Compress
        break
    }
    "focus" {
        $hwnd = Get-MainHwnd
        [void][WinAuto]::ShowWindow($hwnd, $SW_RESTORE)
        [void][WinAuto]::SetForegroundWindow($hwnd)
        Start-Sleep -Milliseconds 200
        Write-Output "focused"
        break
    }
    "capture" {
        if ([string]::IsNullOrEmpty($OutFile)) { throw "OutFile required for capture" }
        $hwnd = Get-MainHwnd
        [void][WinAuto]::SetForegroundWindow($hwnd)
        Start-Sleep -Milliseconds 300
        $r = Get-VisibleRect $hwnd
        $w = $r.Right - $r.Left
        $h = $r.Bottom - $r.Top
        if ($w -le 0 -or $h -le 0) { throw "Invalid capture rect ${w}x${h}" }
        $bmp = New-Object System.Drawing.Bitmap $w, $h
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        try {
            $g.CopyFromScreen($r.Left, $r.Top, 0, 0, (New-Object System.Drawing.Size $w, $h))
            $bmp.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)
        } finally {
            $g.Dispose()
            $bmp.Dispose()
        }
        [pscustomobject]@{ file = $OutFile; width = $w; height = $h; left = $r.Left; top = $r.Top } | ConvertTo-Json -Compress
        break
    }
    "click" {
        [void][WinAuto]::SetCursorPos($X, $Y)
        Start-Sleep -Milliseconds 80
        [WinAuto]::mouse_event($MOUSEEVENTF_LEFTDOWN, 0, 0, 0, [IntPtr]::Zero)
        Start-Sleep -Milliseconds 50
        [WinAuto]::mouse_event($MOUSEEVENTF_LEFTUP, 0, 0, 0, [IntPtr]::Zero)
        Start-Sleep -Milliseconds 100
        Write-Output "clicked $X,$Y"
        break
    }
    default {
        throw "Unknown Action: $Action"
    }
}
