$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$source = @'
using System;
using System.Collections;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

public static class DiskiMacroNative
{
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int X; public int Y; public POINT(int x, int y) { X = x; Y = y; } }

    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool GetClientRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] static extern bool ClientToScreen(IntPtr hWnd, ref POINT lpPoint);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int X, int Y);
    [DllImport("user32.dll")] static extern void mouse_event(uint dwFlags, uint dx, uint dy, int dwData, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint uCode, uint uMapType);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

    const uint MOUSEEVENTF_LEFTDOWN = 0x0002;
    const uint MOUSEEVENTF_LEFTUP = 0x0004;
    const uint MOUSEEVENTF_WHEEL = 0x0800;
    const uint KEYEVENTF_KEYUP = 0x0002;

    static IntPtr target = IntPtr.Zero;
    static int clientLeft = 0;
    static int clientTop = 0;
    static int clientWidth = 0;
    static int clientHeight = 0;

    public static void Init()
    {
        try { SetProcessDpiAwarenessContext(new IntPtr(-4)); }
        catch
        {
            try { SetProcessDPIAware(); } catch { }
        }
    }

    static void RefreshRect(IntPtr hwnd)
    {
        RECT cr;
        GetClientRect(hwnd, out cr);
        POINT p = new POINT(0, 0);
        ClientToScreen(hwnd, ref p);
        clientLeft = p.X;
        clientTop = p.Y;
        clientWidth = cr.Right - cr.Left;
        clientHeight = cr.Bottom - cr.Top;
    }

    static bool IsForeground()
    {
        if (target == IntPtr.Zero || !IsWindow(target)) return false;
        return GetForegroundWindow() == target;
    }

    public static Hashtable Find(string processName)
    {
        Hashtable h = new Hashtable();
        h["found"] = false;
        h["ok"] = true;
        target = IntPtr.Zero;
        if (string.IsNullOrEmpty(processName)) processName = "ZenlessZoneZero";
        processName = processName.Replace(".exe", "").Replace(".EXE", "");
        Process chosen = null;
        try
        {
            Process[] procs = Process.GetProcessesByName(processName);
            foreach (Process p in procs)
            {
                try
                {
                    if (p.MainWindowHandle != IntPtr.Zero)
                    {
                        chosen = p;
                        break;
                    }
                }
                catch { }
            }
        }
        catch (Exception ex)
        {
            h["error"] = ex.Message;
            return h;
        }
        if (chosen == null) return h;
        IntPtr hwnd = chosen.MainWindowHandle;
        RefreshRect(hwnd);
        target = hwnd;
        h["found"] = true;
        h["pid"] = chosen.Id;
        h["clientLeft"] = clientLeft;
        h["clientTop"] = clientTop;
        h["clientWidth"] = clientWidth;
        h["clientHeight"] = clientHeight;
        h["minimized"] = IsIconic(hwnd);
        h["foreground"] = GetForegroundWindow() == hwnd;
        return h;
    }

    public static Hashtable Focus()
    {
        Hashtable h = new Hashtable();
        h["ok"] = false;
        if (target == IntPtr.Zero || !IsWindow(target)) return h;
        try
        {
            if (IsIconic(target)) ShowWindow(target, 9);
            ShowWindow(target, 5);
            BringWindowToTop(target);
            SetForegroundWindow(target);
            Thread.Sleep(120);
            if (GetForegroundWindow() != target)
            {
                try
                {
                    uint pid;
                    uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
                    uint curThread = GetCurrentThreadId();
                    AttachThreadInput(curThread, fgThread, true);
                    keybd_event(0x12, 0, 0, UIntPtr.Zero);
                    keybd_event(0x12, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
                    SetForegroundWindow(target);
                    BringWindowToTop(target);
                    AttachThreadInput(curThread, fgThread, false);
                    Thread.Sleep(160);
                }
                catch { }
            }
        }
        catch { }
        RefreshRect(target);
        h["ok"] = GetForegroundWindow() == target;
        h["foreground"] = GetForegroundWindow() == target;
        return h;
    }

    public static Hashtable Click(int x, int y)
    {
        Hashtable h = new Hashtable();
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (x < 0 || y < 0 || x >= clientWidth || y >= clientHeight)
        {
            h["ok"] = false;
            h["error"] = "out_of_client";
            return h;
        }
        SetCursorPos(clientLeft + x, clientTop + y);
        Thread.Sleep(14);
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
        Thread.Sleep(20);
        mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
        h["ok"] = true;
        return h;
    }

    public static Hashtable Wheel(int x, int y, int delta, int count, int delayMs)
    {
        Hashtable h = new Hashtable();
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (x < 0 || y < 0 || x >= clientWidth || y >= clientHeight)
        {
            h["ok"] = false;
            h["error"] = "out_of_client";
            return h;
        }
        SetCursorPos(clientLeft + x, clientTop + y);
        Thread.Sleep(24);
        for (int i = 0; i < count; i++)
        {
            if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
            mouse_event(MOUSEEVENTF_WHEEL, 0, 0, delta, UIntPtr.Zero);
            if (delayMs > 0) Thread.Sleep(delayMs);
        }
        h["ok"] = true;
        return h;
    }

    static byte ResolveKey(string key)
    {
        if (string.IsNullOrEmpty(key)) return 0;
        string k = key.Trim().ToUpperInvariant();
        if (k == "ESC" || k == "ESCAPE") return 0x1B;
        if (k == "ENTER" || k == "RETURN") return 0x0D;
        if (k == "TAB") return 0x09;
        if (k == "SPACE") return 0x20;
        if (k == "UP") return 0x26;
        if (k == "DOWN") return 0x28;
        if (k == "LEFT") return 0x25;
        if (k == "RIGHT") return 0x27;
        if (k.Length == 1)
        {
            char c = k[0];
            if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9')) return (byte)c;
        }
        return 0;
    }

    public static Hashtable Key(string key, int count)
    {
        Hashtable h = new Hashtable();
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        byte vk = ResolveKey(key);
        if (vk == 0) { h["ok"] = false; h["error"] = "unknown_key"; return h; }
        byte scan = (byte)MapVirtualKey(vk, 0);
        for (int i = 0; i < count; i++)
        {
            if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
            keybd_event(vk, scan, 0, UIntPtr.Zero);
            Thread.Sleep(20);
            keybd_event(vk, scan, KEYEVENTF_KEYUP, UIntPtr.Zero);
            Thread.Sleep(35);
        }
        h["ok"] = true;
        return h;
    }

    public static Hashtable Capture(int x, int y, int width, int height)
    {
        Hashtable h = new Hashtable();
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (x < 0) { width += x; x = 0; }
        if (y < 0) { height += y; y = 0; }
        if (x + width > clientWidth) width = clientWidth - x;
        if (y + height > clientHeight) height = clientHeight - y;
        if (width <= 0 || height <= 0)
        {
            h["ok"] = false;
            h["error"] = "invalid_capture_rect";
            return h;
        }
        try
        {
            using (Bitmap bmp = new Bitmap(width, height, PixelFormat.Format24bppRgb))
            {
                using (Graphics g = Graphics.FromImage(bmp))
                {
                    g.CopyFromScreen(clientLeft + x, clientTop + y, 0, 0, new Size(width, height), CopyPixelOperation.SourceCopy);
                }
                using (MemoryStream ms = new MemoryStream())
                {
                    bmp.Save(ms, ImageFormat.Png);
                    h["ok"] = true;
                    h["image"] = Convert.ToBase64String(ms.ToArray());
                    h["width"] = width;
                    h["height"] = height;
                    return h;
                }
            }
        }
        catch (Exception ex)
        {
            h["ok"] = false;
            h["error"] = "capture_failed: " + ex.Message;
            return h;
        }
    }

    static int[] Signature(int x, int y, int width, int height)
    {
        const int cols = 32;
        const int rows = 16;
        int[] samples = new int[cols * rows];
        using (Bitmap bmp = new Bitmap(width, height, PixelFormat.Format24bppRgb))
        {
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.CopyFromScreen(clientLeft + x, clientTop + y, 0, 0, new Size(width, height), CopyPixelOperation.SourceCopy);
            }
            int index = 0;
            for (int r = 0; r < rows; r++)
            {
                int py = (int)((r + 0.5) * height / rows);
                if (py >= height) py = height - 1;
                for (int c = 0; c < cols; c++)
                {
                    int px = (int)((c + 0.5) * width / cols);
                    if (px >= width) px = width - 1;
                    Color color = bmp.GetPixel(px, py);
                    samples[index++] = (color.R * 299 + color.G * 587 + color.B * 114) / 1000;
                }
            }
        }
        return samples;
    }

    static double SignatureDistance(int[] a, int[] b)
    {
        if (a.Length != b.Length || a.Length == 0) return 0;
        double sum = 0;
        int changed = 0;
        for (int i = 0; i < a.Length; i++)
        {
            int diff = Math.Abs(a[i] - b[i]);
            sum += diff;
            if (diff > 8) changed++;
        }
        double mean = sum / a.Length;
        double changedRatio = (double)changed / a.Length;
        return mean + changedRatio * 8.0;
    }

    public static Hashtable ScrollRow(int x, int y, int delta, int maxTicks, int tickDelayMs, int settleMs, int gridX, int gridY, int gridWidth, int gridHeight)
    {
        Hashtable h = new Hashtable();
        h["ok"] = true;
        h["moved"] = false;
        h["ticks"] = 0;
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (gridX < 0) { gridWidth += gridX; gridX = 0; }
        if (gridY < 0) { gridHeight += gridY; gridY = 0; }
        if (gridX + gridWidth > clientWidth) gridWidth = clientWidth - gridX;
        if (gridY + gridHeight > clientHeight) gridHeight = clientHeight - gridY;
        if (gridWidth <= 0 || gridHeight <= 0)
        {
            h["ok"] = false;
            h["error"] = "invalid_grid_rect";
            return h;
        }
        SetCursorPos(clientLeft + x, clientTop + y);
        Thread.Sleep(180);
        int[] before = Signature(gridX, gridY, gridWidth, gridHeight);
        double lastDistance = 0;
        for (int tick = 1; tick <= maxTicks; tick++)
        {
            if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
            mouse_event(MOUSEEVENTF_WHEEL, 0, 0, delta, UIntPtr.Zero);
            Thread.Sleep(Math.Max(1, tickDelayMs));
            int[] current = Signature(gridX, gridY, gridWidth, gridHeight);
            double distance = SignatureDistance(before, current);
            lastDistance = distance;
            if (distance > 2.4)
            {
                if (settleMs > 0) Thread.Sleep(settleMs);
                h["moved"] = true;
                h["ticks"] = tick;
                h["distance"] = Math.Round(distance, 2);
                return h;
            }
        }
        h["distance"] = Math.Round(lastDistance, 2);
        return h;
    }
}
'@

try {
    Add-Type -AssemblyName System.Drawing
    Add-Type -TypeDefinition $source -ReferencedAssemblies System.Drawing
} catch {
    $err = @{ ok = $false; error = ("compile_failed: " + $_.Exception.Message) }
    [Console]::Out.WriteLine(($err | ConvertTo-Json -Compress -Depth 4))
    [Console]::Out.Flush()
    exit 1
}

[DiskiMacroNative]::Init()

while ($true) {
    $line = [Console]::In.ReadLine()
    if ($null -eq $line) { break }
    if ([string]::IsNullOrWhiteSpace($line)) { continue }

    $resp = $null
    try {
        $req = $line | ConvertFrom-Json
        $cmd = [string]$req.cmd
        switch ($cmd) {
            'find' { $resp = [DiskiMacroNative]::Find([string]$req.process) }
            'focus' { $resp = [DiskiMacroNative]::Focus() }
            'click' { $resp = [DiskiMacroNative]::Click([int]$req.x, [int]$req.y) }
            'wheel' { $resp = [DiskiMacroNative]::Wheel([int]$req.x, [int]$req.y, [int]$req.delta, [int]$req.count, [int]$req.delayMs) }
            'scrollRow' { $resp = [DiskiMacroNative]::ScrollRow([int]$req.x, [int]$req.y, [int]$req.delta, [int]$req.maxTicks, [int]$req.delayMs, [int]$req.settleMs, [int]$req.gridX, [int]$req.gridY, [int]$req.gridWidth, [int]$req.gridHeight) }
            'key' { $resp = [DiskiMacroNative]::Key([string]$req.key, [int]$req.count) }
            'capture' { $resp = [DiskiMacroNative]::Capture([int]$req.x, [int]$req.y, [int]$req.width, [int]$req.height) }
            default { $resp = @{ ok = $false; error = 'unknown_command' } }
        }
    } catch {
        $resp = @{ ok = $false; error = $_.Exception.Message }
    }

    if ($null -eq $resp) { $resp = @{ ok = $false; error = 'null_response' } }
    [Console]::Out.WriteLine(($resp | ConvertTo-Json -Compress -Depth 6))
    [Console]::Out.Flush()
}
