param([int]$Width = 1920, [int]$Height = 1080)
$ErrorActionPreference = "Continue"

if (Get-Command Set-DisplayResolution -ErrorAction SilentlyContinue) {
    Set-DisplayResolution -Width $Width -Height $Height -Force
    Start-Sleep -Seconds 2
} else {
    Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

[StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
    public short dmSpecVersion;
    public short dmDriverVersion;
    public short dmSize;
    public short dmDriverExtra;
    public int dmFields;
    public int dmPositionX;
    public int dmPositionY;
    public int dmDisplayOrientation;
    public int dmDisplayFixedOutput;
    public short dmColor;
    public short dmDuplex;
    public short dmYResolution;
    public short dmTTOption;
    public short dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
    public short dmLogPixels;
    public int dmBitsPerPel;
    public int dmPelsWidth;
    public int dmPelsHeight;
    public int dmDisplayFlags;
    public int dmDisplayFrequency;
    public int dmICMMethod;
    public int dmICMIntent;
    public int dmMediaType;
    public int dmDitherType;
    public int dmReserved1;
    public int dmReserved2;
    public int dmPanningWidth;
    public int dmPanningHeight;
}

public static class DisplayRes {
    [DllImport("user32.dll", CharSet = CharSet.Ansi)]
    public static extern int ChangeDisplaySettings(ref DEVMODE lpDevMode, int dwFlags);
}
"@
    $dm = New-Object DEVMODE
    $dm.dmDeviceName = ""
    $dm.dmFormName = ""
    $dm.dmSize = [int16][System.Runtime.InteropServices.Marshal]::SizeOf([type][DEVMODE])
    $dm.dmFields = 0x00080000 -bor 0x00100000 -bor 0x00040000
    $dm.dmPelsWidth = $Width
    $dm.dmPelsHeight = $Height
    $dm.dmBitsPerPel = 32
    $dm.dmDisplayFrequency = 60
    $rc = [DisplayRes]::ChangeDisplaySettings([ref]$dm, 0)
    Write-Output "ChangeDisplaySettings rc=$rc"
}
Add-Type -AssemblyName System.Windows.Forms
Write-Output ("Screen bounds after set: " + [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.ToString())
