using System;
using System.IO;
using System.Net;
using System.Net.WebSockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using Microsoft.Win32;

public class Program
{
    private const string AppName = "DaphneDesktopAgent";
    private const string LegacyAppName = "IDT107DesktopAgent";
    private const string EmbeddedBasicDllResource = "DaphneDesktopAgent.Native.Basic.dll";
    private static DateTime _lastDiagnosticLogAt = DateTime.MinValue;

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    private static extern bool SetDllDirectory(string lpPathName);

    [DllImport("kernel32.dll")]
    private static extern IntPtr GetConsoleWindow();

    [DllImport("user32.dll")]
    private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    private const int SW_HIDE = 0;

    // Native P/Invoke Imports for Basic.dll (IDT-107 Desktop Reader SDK)
    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int AutoOpenComPort(ref int port, ref byte comAdr, byte baud, ref int handle);

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int OpenComPort(int port, ref byte comAdr, byte baud, ref int handle);

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int CloseComPort();

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int Inventory_G2(ref byte comAdr, byte adrTid, byte lenTid, byte tidFlag, byte[] epcLenAndEpc, ref int totalLen, ref int cardNum, int handle);

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int Inventory_G2(ref byte comAdr, byte qValue, byte session, byte adrTid, byte lenTid, byte tidFlag, byte[] epcLenAndEpc, ref int totalLen, ref int cardNum, int handle);

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int BuzzerAndLEDControl(ref byte comAdr, byte scanTime, byte activeTime, byte intervalTime, int handle);

    [DllImport("Basic.dll", CallingConvention = CallingConvention.StdCall)]
    public static extern int SetPowerDbm(ref byte comAdr, byte power, int handle);

    private static readonly List<WebSocket> clients = new List<WebSocket>();
    private static string lastScannedEpc = "";
    private static DateTime lastScannedTime = DateTime.MinValue;
    private static Mutex? _singleInstanceMutex;

    public static void Main(string[] args)
    {
        EnsureNativeDependencies();
        EnsureAutoStartRegistration();
        TryHideConsoleForSilentStartup(args);

        bool createdNew;
        _singleInstanceMutex = new Mutex(true, $"Global\\{AppName}_SingleInstance_Mutex", out createdNew);

        if (!createdNew)
        {
            // Kill old background orphaned instance so the new window takes over seamlessly!
            try
            {
                var currentProc = System.Diagnostics.Process.GetCurrentProcess();
                foreach (var proc in System.Diagnostics.Process.GetProcessesByName(AppName))
                {
                    if (proc.Id != currentProc.Id)
                    {
                        proc.Kill();
                    }
                }
                Thread.Sleep(500);
            }
            catch { }
        }

        try
        {
            MainAsync(args).GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine("\n[CRITICAL ERROR] Exception caught safely:");
            Console.WriteLine(ex.ToString());
            Console.ResetColor();
            try { File.WriteAllText("agent_crash.log", ex.ToString()); } catch { }
            Console.WriteLine("\nPress Enter to exit...");
            Console.ReadLine();
        }
    }

    public static async Task MainAsync(string[] args)
    {
        Console.Title = "Daphne RFID Desktop Reader Agent Service";
        Console.ForegroundColor = ConsoleColor.Cyan;
        Console.WriteLine("=================================================");
        Console.WriteLine("   Daphne RFID Desktop Reader Background Agent   ");
        Console.WriteLine("=================================================");
        Console.ResetColor();

        // Start Local Http/WebSocket Listener
        HttpListener httpListener = new HttpListener();
        string[] prefixes = new[] {
            "http://localhost:8080/rfid-desktop/",
            "http://127.0.0.1:8080/rfid-desktop/",
            "http://localhost:8089/rfid-desktop/"
        };
        bool started = false;

        foreach (var prefix in prefixes)
        {
            try
            {
                httpListener = new HttpListener();
                httpListener.Prefixes.Add(prefix);
                httpListener.Start();
                Console.ForegroundColor = ConsoleColor.Green;
                Console.WriteLine($"[SUCCESS] WebSocket Server listening at: {prefix.Replace("http", "ws")}");
                Console.ResetColor();
                started = true;
                break;
            }
            catch (Exception) { }
        }

        if (!started)
        {
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("[WARNING] WebSocket listener port 8080 is already in use by another service.");
            Console.ResetColor();
        }
        else
        {
            _ = Task.Run(() => AcceptWebSocketClientsAsync(httpListener));
        }

        // Connect to Reader COM Port
        int port = 0;
        byte comAdr = 0xFF;
        int handle = -1;

        Console.WriteLine("[INFO] Attempting to connect to Daphne Desktop Reader...");
        handle = ConnectDesktopReader(ref port, ref comAdr);

        if (handle > 0)
        {
            Console.ForegroundColor = ConsoleColor.Green;
            Console.WriteLine($"[SUCCESS] Daphne Desktop Reader connected on COM Port: COM{port}");
            Console.ResetColor();

            // Set Reader RF Power from config.json (Default: 15 dBm)
            byte pAddr = 0xFF;
            byte powerDbm = GetConfiguredPowerDbm();
            try
            {
                pAddr = comAdr;
                int pRes = SetPowerDbm(ref pAddr, powerDbm, handle);
                Console.WriteLine($"[INFO] Configured RFID RF Power: {powerDbm} dBm (Result code: {pRes})");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NOTICE] RF Power config note: {ex.Message}");
            }
        }
        else
        {
            Console.ForegroundColor = ConsoleColor.Yellow;
            Console.WriteLine("[WARNING] Could not auto-open Reader COM Port. Ensure USB Reader is plugged in.");
            Console.ResetColor();
        }

        Console.WriteLine("[INFO] Background Agent is running. Keep this window open or minimized.");

        int reconnectCooldown = 0;

        // Polling loop for IDT-107 Reader tags
        while (true)
        {
            try
            {
                if (handle <= 0)
                {
                    reconnectCooldown++;
                    if (reconnectCooldown >= 10) // Retry every 2.5 seconds
                    {
                        reconnectCooldown = 0;
                        handle = ConnectDesktopReader(ref port, ref comAdr);
                        if (handle > 0)
                        {
                            Console.ForegroundColor = ConsoleColor.Green;
                            Console.WriteLine($"[SUCCESS] Daphne Desktop Reader re-connected on COM Port: COM{port}");
                            Console.ResetColor();
                            byte pAddr = comAdr;
                            byte powerDbm = GetConfiguredPowerDbm();
                            try { SetPowerDbm(ref pAddr, powerDbm, handle); Console.WriteLine($"[INFO] Configured RFID RF Power: {powerDbm} dBm"); } catch { }
                        }
                    }
                }

                if (handle > 0)
                {
                    byte[] epcBuffer = new byte[4096];
                    int totalLen = 0;
                    int cardNum = 0;
                    byte queryAddr = comAdr;

                    // The utility that reads successfully uses this Inventory_G2 overload/signature.
                    int res = Inventory_G2(ref queryAddr, 4, 0, 0, 0, 0, epcBuffer, ref totalLen, ref cardNum, handle);

                    // Fallback sequence for firmware variants:
                    // 1) Same address + no explicit Q/session overload.
                    // 2) Broadcast address 0xFF.
                    if (!HasInventoryPayload(cardNum, totalLen))
                    {
                        queryAddr = comAdr;
                        totalLen = 0;
                        cardNum = 0;
                        res = Inventory_G2(ref queryAddr, 0, 0, 0, epcBuffer, ref totalLen, ref cardNum, handle);
                    }

                    if (res == 0x37 || !HasInventoryPayload(cardNum, totalLen))
                    {
                        queryAddr = 0xFF;
                        totalLen = 0;
                        cardNum = 0;
                        res = Inventory_G2(ref queryAddr, 4, 0, 0, 0, 0, epcBuffer, ref totalLen, ref cardNum, handle);
                    }

                    // Keep diagnostics focused on hard errors and unusual no-data states.
                    if (res != 0x04 && res != 0xFB && res != 0x30 && res != 0x00 && res != 0x01
                        && (DateTime.UtcNow - _lastDiagnosticLogAt).TotalSeconds >= 5)
                    {
                        _lastDiagnosticLogAt = DateTime.UtcNow;
                        Console.WriteLine($"[DIAGNOSTIC] Inventory_G2 res=0x{res:X2} ({res}), cardNum={cardNum}, totalLen={totalLen}, comAdr=0x{comAdr:X2}, queryAddr=0x{queryAddr:X2}, buf[0]={epcBuffer[0]}");
                    }

                    if (HasInventoryPayload(cardNum, totalLen))
                    {
                        foreach (var scannedEpc in ParseInventoryBuffer(epcBuffer, totalLen, cardNum))
                        {
                            if (scannedEpc != lastScannedEpc || (DateTime.Now - lastScannedTime).TotalSeconds > 2)
                            {
                                lastScannedEpc = scannedEpc;
                                lastScannedTime = DateTime.Now;

                                Console.ForegroundColor = ConsoleColor.Green;
                                Console.WriteLine($"[{DateTime.Now:HH:mm:ss}] TAG SCANNED -> EPC: {scannedEpc}");
                                Console.ResetColor();

                                try { BuzzerAndLEDControl(ref comAdr, 1, 1, 1, handle); } catch { }
                                BroadcastTag(scannedEpc);
                            }
                        }
                    }
                }
            }
            catch
            {
                // Catch any transient native SDK exception
                handle = -1;
            }

            await Task.Delay(250);
        }
    }

    private static int ConnectDesktopReader(ref int port, ref byte comAdr)
    {
        byte[] baudCodes = new byte[] { 5, 3, 4, 2, 1, 0 };
        foreach (var baud in baudCodes)
        {
            try
            {
                int p = 0;
                byte addr = 0xFF;
                int h = -1;
                int res = AutoOpenComPort(ref p, ref addr, baud, ref h);
                if ((res == 0 || h > 0) && h > 0)
                {
                    port = p;
                    comAdr = addr;
                    return h;
                }
            }
            catch { }
        }

        // Try direct OpenComPort for ports 1..30
        try
        {
            var ports = System.IO.Ports.SerialPort.GetPortNames();
            foreach (var pName in ports)
            {
                var m = System.Text.RegularExpressions.Regex.Match(pName, @"\d+");
                if (m.Success && int.TryParse(m.Value, out int pNum))
                {
                    foreach (var baud in baudCodes)
                    {
                        try
                        {
                            byte addr = 0xFF;
                            int h = -1;
                            int res = OpenComPort(pNum, ref addr, baud, ref h);
                            if ((res == 0 || h > 0) && h > 0)
                            {
                                port = pNum;
                                comAdr = addr;
                                return h;
                            }
                        }
                        catch { }
                    }
                }
            }
        }
        catch { }

        return -1;
    }

    private static async Task AcceptWebSocketClientsAsync(HttpListener listener)
    {
        while (listener.IsListening)
        {
            try
            {
                HttpListenerContext context = await listener.GetContextAsync();
                if (context.Request.IsWebSocketRequest)
                {
                    HttpListenerWebSocketContext wsContext = await context.AcceptWebSocketAsync(null);
                    WebSocket socket = wsContext.WebSocket;
                    lock (clients) { clients.Add(socket); }
                    Console.WriteLine("[WS] New WebApp Client connected to Desktop Reader Service.");
                }
            }
            catch { }
        }
    }

    private static void BroadcastTag(string epc)
    {
        byte[] messageBytes = Encoding.UTF8.GetBytes($"{{\"tagId\":\"{epc}\"}}");
        ArraySegment<byte> buffer = new ArraySegment<byte>(messageBytes);

        lock (clients)
        {
            for (int i = clients.Count - 1; i >= 0; i--)
            {
                var client = clients[i];
                if (client.State == WebSocketState.Open)
                {
                    client.SendAsync(buffer, WebSocketMessageType.Text, true, CancellationToken.None);
                }
                else
                {
                    clients.RemoveAt(i);
                }
            }
        }
    }

    private static bool HasInventoryPayload(int cardNum, int totalLen)
    {
        return cardNum > 0 && totalLen > 0;
    }

    private static void EnsureNativeDependencies()
    {
        try
        {
            string nativeDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                AppName,
                "native");
            Directory.CreateDirectory(nativeDir);

            string basicDllPath = Path.Combine(nativeDir, "Basic.dll");
            if (!File.Exists(basicDllPath) || new FileInfo(basicDllPath).Length == 0)
            {
                using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream(EmbeddedBasicDllResource)
                    ?? throw new FileNotFoundException($"Embedded resource not found: {EmbeddedBasicDllResource}");
                using var fs = new FileStream(basicDllPath, FileMode.Create, FileAccess.Write, FileShare.Read);
                stream.CopyTo(fs);
            }

            SetDllDirectory(nativeDir);

            string currentPath = Environment.GetEnvironmentVariable("PATH") ?? string.Empty;
            if (!currentPath.Split(';', StringSplitOptions.RemoveEmptyEntries)
                .Any(p => string.Equals(p.Trim(), nativeDir, StringComparison.OrdinalIgnoreCase)))
            {
                Environment.SetEnvironmentVariable("PATH", nativeDir + ";" + currentPath);
            }
        }
        catch (Exception ex)
        {
            Console.ForegroundColor = ConsoleColor.Red;
            Console.WriteLine($"[CRITICAL ERROR] Native dependency init failed: {ex.Message}");
            Console.ResetColor();
            throw;
        }
    }

    private static void EnsureAutoStartRegistration()
    {
        try
        {
            string exePath = Environment.ProcessPath ?? string.Empty;
            if (string.IsNullOrWhiteSpace(exePath))
            {
                exePath = Path.Combine(AppContext.BaseDirectory, $"{AppName}.exe");
            }
            if (string.IsNullOrWhiteSpace(exePath)) return;

            string runValue = $"\"{exePath}\" --silent";
            using RegistryKey? runKey = Registry.CurrentUser.CreateSubKey("Software\\Microsoft\\Windows\\CurrentVersion\\Run");

            // Clean legacy startup entry so only Daphne starts automatically.
            if (runKey?.GetValue(LegacyAppName) is not null)
            {
                runKey.DeleteValue(LegacyAppName, false);
            }

            string? existing = runKey?.GetValue(AppName) as string;
            if (!string.Equals(existing, runValue, StringComparison.OrdinalIgnoreCase))
            {
                runKey?.SetValue(AppName, runValue, RegistryValueKind.String);
                Console.WriteLine("[INFO] Auto-start configured for current user.");
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[NOTICE] Auto-start setup skipped: {ex.Message}");
        }
    }

    private static void TryHideConsoleForSilentStartup(string[] args)
    {
        try
        {
            if (!args.Any(a => string.Equals(a, "--silent", StringComparison.OrdinalIgnoreCase)))
            {
                return;
            }

            IntPtr hwnd = GetConsoleWindow();
            if (hwnd != IntPtr.Zero)
            {
                ShowWindow(hwnd, SW_HIDE);
            }
        }
        catch
        {
            // Best-effort silent mode; do nothing if hiding fails.
        }
    }

    private static IEnumerable<string> ParseInventoryBuffer(byte[] epcLenAndEpc, int totalLen, int cardNum)
    {
        var emitted = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        int index = 0;
        int parsedCards = 0;

        while (index < totalLen && index < epcLenAndEpc.Length && parsedCards < Math.Max(cardNum, 1))
        {
            int blockLen = epcLenAndEpc[index];
            int start = index + 1;
            if (blockLen <= 0 || start >= epcLenAndEpc.Length || start + blockLen > epcLenAndEpc.Length)
            {
                break;
            }

            // Reader payloads can include optional PC/RSSI bytes; evaluate common EPC slices.
            var candidates = new List<string>
            {
                BytesToHex(epcLenAndEpc, start, blockLen)
            };
            if (blockLen > 2)
            {
                candidates.Add(BytesToHex(epcLenAndEpc, start + 2, blockLen - 2));
            }
            if (blockLen > 3)
            {
                candidates.Add(BytesToHex(epcLenAndEpc, start + 2, blockLen - 3));
            }

            var selected = SelectLikelyEpc(candidates);
            if (!string.IsNullOrWhiteSpace(selected) && emitted.Add(selected))
            {
                yield return selected;
            }

            index += blockLen + 1;
            parsedCards++;
        }
    }

    private static string SelectLikelyEpc(IEnumerable<string> candidates)
    {
        return candidates
            .Select(s => s?.Trim() ?? string.Empty)
            .Where(IsLikelyEpc)
            .OrderByDescending(s => s.Length)
            .FirstOrDefault() ?? string.Empty;
    }

    private static bool IsLikelyEpc(string value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        if (value.Length < 8 || value.Length > 64 || value.Length % 2 != 0) return false;
        if (value.All(c => c == '0')) return false;
        return value.All(Uri.IsHexDigit);
    }

    private static string BytesToHex(byte[] data, int start, int length)
    {
        if (length <= 0 || start < 0 || start >= data.Length) return string.Empty;
        int end = Math.Min(start + length, data.Length);
        var sb = new StringBuilder((end - start) * 2);
        for (int i = start; i < end; i++)
        {
            sb.Append(data[i].ToString("X2"));
        }
        return sb.ToString();
    }

    private static byte GetConfiguredPowerDbm()
    {
        try
        {
            string configPath = Path.Combine(AppContext.BaseDirectory, "config.json");
            if (!File.Exists(configPath))
            {
                string localAppDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    AppName);
                string altConfigPath = Path.Combine(localAppDir, "config.json");
                if (File.Exists(altConfigPath))
                {
                    configPath = altConfigPath;
                }
                else
                {
                    string defaultConfigJson = @"{
  ""PowerDbm"": 15,
  ""Comment"": ""RFID Reader Antenna Power in dBm (Valid range: 0 to 30. Default: 15. 30 = Max Power, 10-15 = Medium/Short Range)""
}";
                    try
                    {
                        File.WriteAllText(configPath, defaultConfigJson);
                        Console.WriteLine($"[INFO] Created default config.json with PowerDbm = 15 at {configPath}");
                    }
                    catch
                    {
                        try
                        {
                            Directory.CreateDirectory(localAppDir);
                            File.WriteAllText(altConfigPath, defaultConfigJson);
                            Console.WriteLine($"[INFO] Created default config.json with PowerDbm = 15 at {altConfigPath}");
                        }
                        catch { }
                    }
                    return 15;
                }
            }

            string content = File.ReadAllText(configPath);
            var match = System.Text.RegularExpressions.Regex.Match(content, @"""PowerDbm""\s*:\s*(\d+)");
            if (match.Success && int.TryParse(match.Groups[1].Value, out int powerVal))
            {
                byte power = (byte)Math.Clamp(powerVal, 0, 30);
                return power;
            }
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[NOTICE] Could not read config.json: {ex.Message}");
        }
        return 15;
    }
}
