$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)

$source = @'
using System;
using System.Collections;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Principal;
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

    public static Hashtable Elevated()
    {
        Hashtable h = new Hashtable();
        h["ok"] = true;
        h["elevated"] = false;
        try
        {
            WindowsIdentity identity = WindowsIdentity.GetCurrent();
            WindowsPrincipal principal = new WindowsPrincipal(identity);
            h["elevated"] = principal.IsInRole(WindowsBuiltInRole.Administrator);
        }
        catch (Exception ex)
        {
            h["ok"] = false;
            h["error"] = ex.Message;
        }
        return h;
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
        processName = Path.GetFileNameWithoutExtension(processName.Trim());
        IntPtr hwnd = IntPtr.Zero;
        int pid = 0;
        Process[] procs = null;
        try
        {
            // 먼저 정확한 이름으로 찾는다.
        procs = Process.GetProcessesByName(processName);
        foreach (Process p in procs)
        {
            try
            {
                IntPtr handle = p.MainWindowHandle;
                if (handle != IntPtr.Zero)
                {
                    hwnd = handle;
                    pid = p.Id;
                    break;
                }
            }
            catch { }
        }
        // 정확한 이름으로 찾지 못하면 'Zenless'가 포함된 프로세스를 찾는다 (클라우드 버전 대응).
        if (hwnd == IntPtr.Zero)
        {
            foreach (Process p in Process.GetProcesses())
            {
                try
                {
                    if (p.ProcessName.IndexOf("Zenless", StringComparison.OrdinalIgnoreCase) >= 0 ||
                        p.ProcessName.IndexOf("ZoneZero", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        IntPtr handle = p.MainWindowHandle;
                        if (handle != IntPtr.Zero)
                        {
                            hwnd = handle;
                            pid = p.Id;
                            break;
                        }
                    }
                }
                catch { }
            }
        }
        }
        catch (Exception ex)
        {
            h["error"] = ex.Message;
            return h;
        }
        finally
        {
            if (procs != null)
            {
                foreach (Process p in procs) { try { p.Dispose(); } catch { } }
            }
        }
        if (hwnd == IntPtr.Zero) return h;
        RefreshRect(hwnd);
        if (clientWidth <= 0 || clientHeight <= 0)
        {
            h["error"] = "game_window_unavailable";
            return h;
        }
        target = hwnd;
        h["found"] = true;
        h["pid"] = pid;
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
                uint pid;
                uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
                uint curThread = GetCurrentThreadId();
                bool attached = false;
                try
                {
                    if (fgThread != 0 && fgThread != curThread) attached = AttachThreadInput(curThread, fgThread, true);
                    keybd_event(0x12, 0, 0, UIntPtr.Zero);
                    keybd_event(0x12, 0, KEYEVENTF_KEYUP, UIntPtr.Zero);
                    SetForegroundWindow(target);
                    BringWindowToTop(target);
                    Thread.Sleep(160);
                }
                catch { }
                finally
                {
                    if (attached) { try { AttachThreadInput(curThread, fgThread, false); } catch { } }
                }
            }
        }
        catch { }
        RefreshRect(target);
        h["ok"] = GetForegroundWindow() == target;
        h["foreground"] = GetForegroundWindow() == target;
        return h;
    }

    public static Hashtable Geometry()
    {
        Hashtable h = new Hashtable();
        h["ok"] = false;
        if (target == IntPtr.Zero || !IsWindow(target)) { h["error"] = "game_not_found"; return h; }
        RefreshRect(target);
        h["ok"] = true;
        h["clientLeft"] = clientLeft;
        h["clientTop"] = clientTop;
        h["clientWidth"] = clientWidth;
        h["clientHeight"] = clientHeight;
        h["minimized"] = IsIconic(target);
        h["foreground"] = GetForegroundWindow() == target;
        return h;
    }

    public static Hashtable Drag(int x1, int y1, int x2, int y2, int durationMs)
    {
        Hashtable h = new Hashtable();
        if (!IsForeground()) { h["ok"] = false; h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (x1 < 0 || y1 < 0 || x2 < 0 || y2 < 0 || x1 >= clientWidth || x2 >= clientWidth || y1 >= clientHeight || y2 >= clientHeight)
        {
            h["ok"] = false;
            h["error"] = "out_of_client";
            return h;
        }
        int duration = Math.Max(40, Math.Min(2000, durationMs));
        SetCursorPos(clientLeft + x1, clientTop + y1);
        Thread.Sleep(30);
        mouse_event(MOUSEEVENTF_LEFTDOWN, 0, 0, 0, UIntPtr.Zero);
        try
        {
            int steps = Math.Max(1, duration / 20);
            for (int i = 1; i <= steps; i++)
            {
                if (!IsForeground())
                {
                    h["ok"] = false;
                    h["error"] = "game_not_foreground";
                    return h;
                }
                int x = x1 + (x2 - x1) * i / steps;
                int y = y1 + (y2 - y1) * i / steps;
                SetCursorPos(clientLeft + x, clientTop + y);
                Thread.Sleep(Math.Max(1, duration / steps));
            }
            h["ok"] = true;
            return h;
        }
        finally
        {
            // Always release the left button, even if an exception occurs.
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
        }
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
        try
        {
            Thread.Sleep(20);
        }
        finally
        {
            mouse_event(MOUSEEVENTF_LEFTUP, 0, 0, 0, UIntPtr.Zero);
        }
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
        count = Math.Max(0, Math.Min(240, count));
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

    static void ClampCaptureRect(ref int x, ref int y, ref int width, ref int height)
    {
        if (x < 0) { width += x; x = 0; }
        if (y < 0) { height += y; y = 0; }
        if (x + width > clientWidth) width = clientWidth - x;
        if (y + height > clientHeight) height = clientHeight - y;
        if (x < 0) x = 0;
        if (y < 0) y = 0;
        if (width < 0) width = 0;
        if (height < 0) height = 0;
    }

    public static Hashtable Pixel(int x, int y)
    {
        Hashtable h = new Hashtable();
        h["ok"] = false;
        if (!IsForeground()) { h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        if (x < 0 || y < 0 || x >= clientWidth || y >= clientHeight)
        {
            h["error"] = "out_of_client";
            return h;
        }
        try
        {
            using (Bitmap bmp = new Bitmap(1, 1, PixelFormat.Format24bppRgb))
            {
                using (Graphics g = Graphics.FromImage(bmp))
                {
                    g.CopyFromScreen(clientLeft + x, clientTop + y, 0, 0, new Size(1, 1), CopyPixelOperation.SourceCopy);
                }
                Color color = bmp.GetPixel(0, 0);
                h["ok"] = true;
                h["r"] = color.R;
                h["g"] = color.G;
                h["b"] = color.B;
                return h;
            }
        }
        catch (Exception ex)
        {
            h["error"] = "pixel_failed: " + ex.Message;
            return h;
        }
    }

    public static Hashtable MonitorSignature(int x, int y, int width, int height)
    {
        Hashtable h = new Hashtable();
        h["ok"] = false;
        if (!IsForeground()) { h["error"] = "game_not_foreground"; return h; }
        RefreshRect(target);
        ClampCaptureRect(ref x, ref y, ref width, ref height);
        if (width <= 0 || height <= 0)
        {
            h["error"] = "invalid_capture_rect";
            return h;
        }
        try
        {
            int[] samples = new int[48];
            using (Bitmap bmp = new Bitmap(width, height, PixelFormat.Format24bppRgb))
            {
                using (Graphics g = Graphics.FromImage(bmp))
                {
                    g.CopyFromScreen(clientLeft + x, clientTop + y, 0, 0, new Size(width, height), CopyPixelOperation.SourceCopy);
                }
                int index = 0;
                for (int row = 0; row < 4; row++)
                {
                    int py = (int)Math.Round((row + 0.5) * height / 4.0);
                    if (py >= height) py = height - 1;
                    for (int col = 0; col < 12; col++)
                    {
                        int px = (int)Math.Round((col + 0.5) * width / 12.0);
                        if (px >= width) px = width - 1;
                        Color color = bmp.GetPixel(px, py);
                        samples[index++] = (color.R * 299 + color.G * 587 + color.B * 114) / 1000;
                    }
                }
            }
            int[] ordered = (int[])samples.Clone();
            Array.Sort(ordered);
            int low = ordered[(int)Math.Floor((ordered.Length - 1) * 0.02)];
            int high = ordered[(int)Math.Ceiling((ordered.Length - 1) * 0.98)];
            if (high - low < 12)
            {
                for (int i = 0; i < samples.Length; i++) samples[i] = 128;
            }
            else
            {
                for (int i = 0; i < samples.Length; i++)
                {
                    double mapped = (samples[i] - low) * 255.0 / (high - low);
                    samples[i] = Math.Max(0, Math.Min(255, (int)Math.Round(mapped)));
                }
            }
                    h["ok"] = true;
        h["samples"] = samples;
        return h;
        }
        catch (Exception ex)
        {
            h["error"] = "signature_failed: " + ex.Message;
            return h;
        }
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
            'geometry' { $resp = [DiskiMacroNative]::Geometry() }
            'elevated' { $resp = [DiskiMacroNative]::Elevated() }
            'click' { $resp = [DiskiMacroNative]::Click([int]$req.x, [int]$req.y) }
            'drag' { $resp = [DiskiMacroNative]::Drag([int]$req.x1, [int]$req.y1, [int]$req.x2, [int]$req.y2, [int]$req.durationMs) }
            'wheel' { $resp = [DiskiMacroNative]::Wheel([int]$req.x, [int]$req.y, [int]$req.delta, [int]$req.count, [int]$req.delayMs) }
            'pixel' { $resp = [DiskiMacroNative]::Pixel([int]$req.x, [int]$req.y) }
            'signature' { $resp = [DiskiMacroNative]::MonitorSignature([int]$req.x, [int]$req.y, [int]$req.width, [int]$req.height) }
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
