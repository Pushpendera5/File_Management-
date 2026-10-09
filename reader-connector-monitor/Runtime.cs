using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Data.SqlClient;

namespace ReaderConnectorMonitor;

// MonitorConnectorRuntime is the top-level coordinator for fixed readers.
// It keeps the reader sessions in sync with the database, refreshes the EPC allowlist,
// and pushes accepted reads into the ingress queue.
public sealed class MonitorConnectorRuntime(string connectionString, ConnectorRuntimeOptions options) : IDisposable
{
    private readonly ConcurrentDictionary<string, ReaderSession> _sessions = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, byte> _allowedEpcTokens = new(StringComparer.OrdinalIgnoreCase);
    private DateTime _lastAllowlistRefreshUtc = DateTime.MinValue;
    private volatile bool _allowlistLoaded;
    private readonly CancellationTokenSource _cts = new();
    private Task? _loopTask;

    public void Start()
    {
        if (_loopTask is not null) return;
        _loopTask = Task.Run(RunLoopAsync);
    }

    public List<RuntimeSnapshot> GetSnapshot() => _sessions.Values
        .Select(s => new RuntimeSnapshot(s.ReaderId, s.LocationDisplay ?? s.LocationCode ?? "-", s.Ip, s.ConfiguredPort, s.Status, s.LastCheck, s.TotalReads))
        .OrderBy(s => s.ReaderId)
        .ToList();

    private async Task RunLoopAsync()
    {
        while (!_cts.IsCancellationRequested)
        {
            try
            {
                // Keep the allowlist fresh so newly tagged files start matching without restart.
                await RefreshTaggedEpcAllowlistAsync(_cts.Token);
                // Reconcile configured readers with active TCP/SDK sessions.
                await SyncMappingsAsync(_cts.Token);
            }
            catch
            {
                // keep runtime alive
            }

            await Task.Delay(TimeSpan.FromSeconds(options.SyncIntervalSeconds), _cts.Token);
        }
    }

    private async Task SyncMappingsAsync(CancellationToken token)
    {
        var mappings = await LoadMappingsAsync(connectionString, token);
        var byReader = mappings.ToDictionary(x => x.ReaderId, x => x, StringComparer.OrdinalIgnoreCase);

        foreach (var existing in _sessions.Values.ToArray())
        {
            if (!byReader.TryGetValue(existing.ReaderId, out var m) || !existing.Matches(m))
            {
                await StopSessionAsync(existing.ReaderId);
            }
        }

        foreach (var mapping in mappings)
        {
            if (_sessions.ContainsKey(mapping.ReaderId)) continue;
            var session = new ReaderSession(mapping, connectionString, options, ResolveAllowlistedEpcToken);
            if (_sessions.TryAdd(mapping.ReaderId, session))
            {
                session.Start(_cts.Token);
            }
        }
    }

    private async Task StopSessionAsync(string readerId)
    {
        if (_sessions.TryRemove(readerId, out var s))
        {
            await s.StopAsync();
        }
    }

    public void Dispose()
    {
        _cts.Cancel();
        foreach (var id in _sessions.Keys.ToArray())
        {
            StopSessionAsync(id).GetAwaiter().GetResult();
        }
    }

    private static async Task<List<FixedReaderMapping>> LoadMappingsAsync(string conn, CancellationToken token)
    {
        // Readers are loaded from master tables plus the latest fixed mapping row per reader.
        const string sql = @"
SELECT
    mr.ReaderId,
    COALESCE(NULLIF(LTRIM(RTRIM(fm.LocationCode)), ''), NULLIF(LTRIM(RTRIM(mr.LocationCode)), ''), '-') AS LocationCode,
    COALESCE(NULLIF(LTRIM(RTRIM(ml.LocationName)), ''), NULLIF(LTRIM(RTRIM(fm.LocationCode)), ''), NULLIF(LTRIM(RTRIM(mr.LocationCode)), ''), '-') AS LocationDisplay,
    COALESCE(TRY_CONVERT(int, fm.Port), TRY_CONVERT(int, mr.Port), 0) AS Port,
    COALESCE(NULLIF(LTRIM(RTRIM(fm.Remarks)), ''), NULLIF(LTRIM(RTRIM(mr.Remarks)), ''), '') AS Remarks,
    mr.IpAddress
FROM dbo.MasterReaders mr
OUTER APPLY (
    SELECT TOP 1 f.LocationCode, f.Port, f.Remarks
    FROM dbo.RfidFixedReaderMappings f
    WHERE f.ReaderId = mr.ReaderId
    ORDER BY f.Id DESC
) fm
LEFT JOIN dbo.MasterLocations ml ON ml.LocationCode = COALESCE(NULLIF(LTRIM(RTRIM(fm.LocationCode)), ''), NULLIF(LTRIM(RTRIM(mr.LocationCode)), ''))
WHERE UPPER(LTRIM(RTRIM(ISNULL(mr.ReaderType, '')))) LIKE '%FIXED%'";
        var list = new List<FixedReaderMapping>();

        await using var connection = new SqlConnection(conn);
        await connection.OpenAsync(token);
        await using var command = new SqlCommand(sql, connection);

        await using var reader = await command.ExecuteReaderAsync(token);
        while (await reader.ReadAsync(token))
        {
            var readerId = Convert.ToString(reader["ReaderId"])?.Trim() ?? string.Empty;
            var locationCode = reader["LocationCode"] is DBNull ? null : Convert.ToString(reader["LocationCode"]);
            var locationDisplay = reader["LocationDisplay"] is DBNull ? locationCode : Convert.ToString(reader["LocationDisplay"]);
            var remarks = reader["Remarks"] is DBNull ? string.Empty : Convert.ToString(reader["Remarks"]) ?? string.Empty;
            var ipFromReaderMaster = reader["IpAddress"] is DBNull ? string.Empty : Convert.ToString(reader["IpAddress"]) ?? string.Empty;
            var ip = ExtractFirstValue(remarks, "IP", "Static IP", "IpAddress");
            if (string.IsNullOrWhiteSpace(ip)) ip = ipFromReaderMaster.Trim();

            var dbPort = reader["Port"] is DBNull ? 0 : Convert.ToInt32(reader["Port"]);
            var configuredPort = dbPort > 0 ? dbPort : 0;

            if (string.IsNullOrWhiteSpace(readerId) || string.IsNullOrWhiteSpace(ip))
            {
                continue;
            }

            // Strict mode: run only when dedicated Port column has a valid value.
            if (configuredPort <= 0)
            {
                continue;
            }

            list.Add(new FixedReaderMapping(readerId, locationCode, locationDisplay, ip, configuredPort, configuredPort));
        }

        return list;
    }

    internal static async Task EnqueueIngressAsync(string conn, RfidReadEventRequest request, ConnectorRuntimeOptions opt, string rawPayload, CancellationToken token)
    {
        var readAt = request.ReadAt ?? DateTime.UtcNow;
        // Drop repeated same-state reads before they become queue noise.
        var isSameStateDuplicate = await HasRecentIngressStateAsync(conn, request, opt, readAt, token);
        if (isSameStateDuplicate)
        {
            return;
        }

        var hash = BuildEventHash(request, opt.DeduplicationWindowSeconds);

        const string sql = @"
INSERT INTO dbo.RfidReadIngress
    (ReaderId, RfidTagId, EpcNumber, ArmyNumber, SignalStrength, LocationCode, ReadAt, Source, EventHash, Status, Attempts, LastError, ProcessedAt, RawPayload, CreatedAt)
VALUES
    (@ReaderId, @RfidTagId, @EpcNumber, @ArmyNumber, @SignalStrength, @LocationCode, @ReadAt, @Source, @EventHash, @Status, @Attempts, @LastError, @ProcessedAt, @RawPayload, SYSUTCDATETIME());";

        try
        {
            await using var connection = new SqlConnection(conn);
            await connection.OpenAsync(token);
            await using var command = new SqlCommand(sql, connection);
            command.Parameters.AddRange(new[]
            {
                new SqlParameter("@ReaderId", request.ReaderId),
                new SqlParameter("@RfidTagId", (object?)request.RfidTagId ?? DBNull.Value),
                new SqlParameter("@EpcNumber", (object?)request.EpcNumber ?? DBNull.Value),
                new SqlParameter("@ArmyNumber", (object?)request.ArmyNumber ?? DBNull.Value),
                new SqlParameter("@SignalStrength", (object?)request.SignalStrength ?? DBNull.Value),
                new SqlParameter("@LocationCode", (object?)request.LocationCode ?? DBNull.Value),
                new SqlParameter("@ReadAt", readAt),
                new SqlParameter("@Source", "MonitorConnector"),
                new SqlParameter("@EventHash", hash),
                new SqlParameter("@Status", "Pending"),
                new SqlParameter("@Attempts", (object)0),
                new SqlParameter("@LastError", DBNull.Value),
                new SqlParameter("@ProcessedAt", DBNull.Value),
                new SqlParameter("@RawPayload", rawPayload)
            });

            await command.ExecuteNonQueryAsync(token);
        }
        catch (SqlException ex) when (ex.Number is 2627 or 2601)
        {
            // dedupe ignore
        }
    }

    private static async Task<bool> HasRecentIngressStateAsync(string conn, RfidReadEventRequest request, ConnectorRuntimeOptions opt, DateTime readAtUtc, CancellationToken token)
    {
        if (string.IsNullOrWhiteSpace(request.ReaderId)) return false;

        // Normalize EPC/RFID/Army values so spacing and symbol differences do not create fake duplicates.
        var stateToken = NormalizeToken(request.EpcNumber ?? request.RfidTagId ?? request.ArmyNumber);
        if (string.IsNullOrWhiteSpace(stateToken)) return false;

        var cooldownSeconds = Math.Clamp(opt.SameStateCooldownSeconds, 1, 86400);
        var since = readAtUtc.ToUniversalTime().AddSeconds(-cooldownSeconds);
        var locationCode = (request.LocationCode ?? string.Empty).Trim();

        const string sql = @"
SELECT TOP 1 Id
FROM dbo.RfidReadIngress
WHERE UPPER(LTRIM(RTRIM(ISNULL(ReaderId, '')))) = UPPER(@ReaderId)
  AND (
        UPPER(LTRIM(RTRIM(ISNULL(EpcNumber, '')))) = UPPER(@Token)
     OR UPPER(LTRIM(RTRIM(ISNULL(RfidTagId, '')))) = UPPER(@Token)
     OR UPPER(LTRIM(RTRIM(ISNULL(ArmyNumber, '')))) = UPPER(@Token)
  )
  AND UPPER(LTRIM(RTRIM(ISNULL(LocationCode, '')))) = UPPER(@LocationCode)
  AND ReadAt >= @Since
ORDER BY ReadAt DESC, Id DESC;";

        try
        {
            await using var connection = new SqlConnection(conn);
            await connection.OpenAsync(token);
            await using var command = new SqlCommand(sql, connection);
            command.Parameters.AddRange(new[]
            {
                new SqlParameter("@ReaderId", request.ReaderId.Trim()),
                new SqlParameter("@Token", stateToken),
                new SqlParameter("@LocationCode", locationCode),
                new SqlParameter("@Since", since)
            });

            var existing = await command.ExecuteScalarAsync(token);
            return existing is not null;
        }
        catch (SqlException ex) when (ex.Number == 207)
        {
            return false;
        }
    }

    private bool IsAllowedEpcToken(string epc)
    {
        if (!options.FilterOnlyRegisteredEpc) return true;

        // Fail-open until first successful allowlist load to avoid startup data loss.
        if (!_allowlistLoaded) return true;

        return !string.IsNullOrWhiteSpace(ResolveAllowlistedEpcToken(epc));
    }

    private string? ResolveAllowlistedEpcToken(string epc)
    {
        var normalized = NormalizeToken(epc);
        if (string.IsNullOrWhiteSpace(normalized)) return null;

        if (!_allowlistLoaded) return null;
        if (_allowedEpcTokens.ContainsKey(normalized)) return normalized;

        // Readers may include frame bytes around EPC; map those payloads to canonical registered EPC.
        var matched = _allowedEpcTokens.Keys
            .Where(allowlisted =>
                normalized.Contains(allowlisted, StringComparison.OrdinalIgnoreCase)
                || allowlisted.Contains(normalized, StringComparison.OrdinalIgnoreCase))
            .OrderByDescending(allowlisted => allowlisted.Length)
            .FirstOrDefault();

        return string.IsNullOrWhiteSpace(matched) ? null : matched;
    }

    private async Task RefreshTaggedEpcAllowlistAsync(CancellationToken token)
    {
        if (!options.FilterOnlyRegisteredEpc) return;

        var nowUtc = DateTime.UtcNow;
        if (nowUtc - _lastAllowlistRefreshUtc < TimeSpan.FromSeconds(Math.Max(5, options.TaggedEpcRefreshSeconds)))
        {
            return;
        }

        // Allowlist is built from registered files only, so unregistered EPCs are ignored early.
        const string sql = @"
IF OBJECT_ID('dbo.FileRecords', 'U') IS NOT NULL
BEGIN
    SELECT
        UPPER(LTRIM(RTRIM(COALESCE(NULLIF(EpcNumber, ''), NULLIF(RfidTagId, ''))))) AS Token
    FROM dbo.FileRecords
    WHERE NULLIF(LTRIM(RTRIM(COALESCE(EpcNumber, RfidTagId))), '') IS NOT NULL;
END
ELSE IF OBJECT_ID('dbo.Files', 'U') IS NOT NULL
BEGIN
    SELECT
        UPPER(LTRIM(RTRIM(COALESCE(NULLIF(EpcNumber, ''), NULLIF(RfidTagId, ''))))) AS Token
    FROM dbo.Files
    WHERE NULLIF(LTRIM(RTRIM(COALESCE(EpcNumber, RfidTagId))), '') IS NOT NULL;
END";

        var next = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync(token);
        await using var command = new SqlCommand(sql, connection);
        await using var reader = await command.ExecuteReaderAsync(token);

        while (await reader.ReadAsync(token))
        {
            var tokenValue = NormalizeToken(Convert.ToString(reader["Token"]));
            if (string.IsNullOrWhiteSpace(tokenValue)) continue;
            if (!LooksLikeEpc(tokenValue)) continue;
            next.Add(tokenValue);
        }

        _allowedEpcTokens.Clear();
        foreach (var tokenValue in next)
        {
            _allowedEpcTokens.TryAdd(tokenValue, 0);
        }

        _allowlistLoaded = true;
        _lastAllowlistRefreshUtc = nowUtc;
    }

    private static string BuildEventHash(RfidReadEventRequest request, int windowSeconds)
    {
        // Event hash is the low-level dedupe key for near-identical scans in the same time bucket.
        var readAt = request.ReadAt ?? DateTime.UtcNow;
        var bucket = new DateTime(readAt.Ticks - (readAt.Ticks % TimeSpan.FromSeconds(Math.Max(1, windowSeconds)).Ticks), DateTimeKind.Utc);

        var payload = string.Join('|', new[]
        {
            request.ReaderId?.Trim().ToUpperInvariant() ?? string.Empty,
            request.RfidTagId?.Trim().ToUpperInvariant() ?? string.Empty,
            request.EpcNumber?.Trim().ToUpperInvariant() ?? string.Empty,
            request.ArmyNumber?.Trim().ToUpperInvariant() ?? string.Empty,
            request.LocationCode?.Trim().ToUpperInvariant() ?? string.Empty,
            bucket.ToString("yyyyMMddHHmmss")
        });

        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexString(bytes);
    }

    private static string ExtractKeyValue(string input, string key)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;
        var pattern = $"{Regex.Escape(key)}\\s*:\\s*([^|]+)";
        var match = Regex.Match(input, pattern, RegexOptions.IgnoreCase);
        return match.Success ? match.Groups[1].Value.Trim() : string.Empty;
    }

    private static string ExtractFirstValue(string input, params string[] keys)
    {
        foreach (var key in keys)
        {
            var value = ExtractKeyValue(input, key);
            if (!string.IsNullOrWhiteSpace(value)) return value;
        }

        return string.Empty;
    }

    private static string NormalizeToken(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return string.Empty;
        var upper = value.Trim().ToUpperInvariant();
        return new string(upper.Where(ch => char.IsLetterOrDigit(ch)).ToArray());
    }

    private static bool LooksLikeEpc(string value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        if (value.Length < 4 || value.Length % 2 != 0) return false;
        return value.All(ch => char.IsDigit(ch) || (ch >= 'A' && ch <= 'F'));
    }

    internal static void AppendRuntimeLog(string message)
    {
        try
        {
            var path = Path.Combine(AppContext.BaseDirectory, "monitor-runtime.log");
            File.AppendAllText(path, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss.fff} {message}{Environment.NewLine}");
        }
        catch
        {
            // Diagnostics must never interrupt reader ingestion.
        }
    }
}

// ReaderSession represents one live fixed-reader connection.
// It can run in TCP text mode or native SDK mode depending on configuration.
public sealed class ReaderSession(
    FixedReaderMapping mapping,
    string connectionString,
    ConnectorRuntimeOptions options,
    Func<string, string?> resolveAllowlistedEpcToken)
{
    private readonly CancellationTokenSource _cts = new();

    public string ReaderId { get; } = mapping.ReaderId;
    public string Ip { get; } = mapping.Ip;
    public int Port { get; } = mapping.Port;
    public int ConfiguredPort { get; } = mapping.ConfiguredPort;
    public string? LocationCode { get; } = mapping.LocationCode;
    public string? LocationDisplay { get; } = mapping.LocationDisplay;
    public string Status { get; private set; } = "Starting";
    public string LastCheck { get; private set; } = DateTime.Now.ToString("HH:mm:ss");
    public long TotalReads { get; private set; }

    public bool Matches(FixedReaderMapping m) =>
        string.Equals(ReaderId, m.ReaderId, StringComparison.OrdinalIgnoreCase)
        && string.Equals(Ip, m.Ip, StringComparison.OrdinalIgnoreCase)
        && Port == m.Port
        && string.Equals(LocationCode ?? string.Empty, m.LocationCode ?? string.Empty, StringComparison.OrdinalIgnoreCase)
        && string.Equals(LocationDisplay ?? string.Empty, m.LocationDisplay ?? string.Empty, StringComparison.OrdinalIgnoreCase)
        && ConfiguredPort == m.ConfiguredPort;

    public void Start(CancellationToken parentToken)
    {
        _ = Task.Run(() => RunAsync(parentToken));
    }

    public Task StopAsync()
    {
        _cts.Cancel();
        return Task.CompletedTask;
    }

    private async Task RunAsync(CancellationToken parentToken)
    {
        using var linked = CancellationTokenSource.CreateLinkedTokenSource(parentToken, _cts.Token);
        var token = linked.Token;

        while (!token.IsCancellationRequested)
        {
            try
            {
                if (options.UseIdtSdk)
                {
                    await RunWithIdtSdkAsync(token);
                }
                else
                {
                    await RunWithTcpTextAsync(token);
                }
            }
            catch (DllNotFoundException)
            {
                Status = "SDK Missing";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
            }
            catch (EntryPointNotFoundException)
            {
                Status = "SDK Incompatible";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
            }
            catch (OperationCanceledException)
            {
                if (token.IsCancellationRequested)
                {
                    break;
                }

                Status = "No Link";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
            }
            catch
            {
                Status = "No Link";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
            }

            await Task.Delay(TimeSpan.FromSeconds(options.ReconnectDelaySeconds), token);
        }

        Status = "Stopped";
    }

    private async Task RunWithTcpTextAsync(CancellationToken token)
    {
        // Client mode: connect to the reader IP/port and read raw text payloads.
        if (string.Equals(options.TcpConnectionMode, "Server", StringComparison.OrdinalIgnoreCase))
        {
            await RunWithTcpServerModeAsync(token);
            return;
        }

        Status = "Connecting";
        LastCheck = DateTime.Now.ToString("HH:mm:ss");

        using var client = new TcpClient();
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(options.ConnectTimeoutSeconds));
        using var connectCts = CancellationTokenSource.CreateLinkedTokenSource(token, timeout.Token);
        await client.ConnectAsync(Ip, Port, connectCts.Token);

        Status = "Connected";
        LastCheck = DateTime.Now.ToString("HH:mm:ss");

        await ConsumeTcpClientAsync(client, token);
    }

    private async Task RunWithTcpServerModeAsync(CancellationToken token)
    {
        // Server mode is mainly useful for local testing tools that push payloads into the connector.
        Status = "Listening";
        LastCheck = DateTime.Now.ToString("HH:mm:ss");

        var bindAddress = IPAddress.Any;
        using var listener = new TcpListener(bindAddress, Port);
        listener.Start();

        while (!token.IsCancellationRequested)
        {
            TcpClient? accepted = null;
            try
            {
                using var acceptTimeout = new CancellationTokenSource(TimeSpan.FromSeconds(options.ConnectTimeoutSeconds));
                using var acceptCts = CancellationTokenSource.CreateLinkedTokenSource(token, acceptTimeout.Token);
                accepted = await listener.AcceptTcpClientAsync(acceptCts.Token);

                var remoteIp = ((IPEndPoint?)accepted.Client.RemoteEndPoint)?.Address?.ToString() ?? string.Empty;
                var normalizedRemoteIp = remoteIp.StartsWith("::ffff:", StringComparison.OrdinalIgnoreCase)
                    ? remoteIp[7..]
                    : remoteIp;
                if (!string.IsNullOrWhiteSpace(Ip)
                    && !string.Equals(normalizedRemoteIp, Ip, StringComparison.OrdinalIgnoreCase))
                {
                    MonitorConnectorRuntime.AppendRuntimeLog($"Rejected TCP client for reader {ReaderId} on port {Port}. Expected {Ip}, got {normalizedRemoteIp}.");
                    accepted.Dispose();
                    accepted = null;
                    Status = "Listening";
                    LastCheck = DateTime.Now.ToString("HH:mm:ss");
                    continue;
                }

                Status = "Connected";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
                MonitorConnectorRuntime.AppendRuntimeLog($"Accepted TCP client for reader {ReaderId} on port {Port} from {normalizedRemoteIp}.");
                await ConsumeTcpClientAsync(accepted, token);
            }
            catch (OperationCanceledException) when (!token.IsCancellationRequested)
            {
                Status = "Listening";
                LastCheck = DateTime.Now.ToString("HH:mm:ss");
            }
            finally
            {
                accepted?.Dispose();
            }
        }
    }

    private async Task ConsumeTcpClientAsync(TcpClient client, CancellationToken token)
    {
        // The connector tries multiple decodings because readers often send mixed binary/text frames.
        using var stream = client.GetStream();
        var bufferSize = Math.Max(256, options.TcpReadBufferBytes);
        var readBuffer = new byte[bufferSize];

        while (!token.IsCancellationRequested && client.Connected)
        {
            int bytesRead;
            using var readTimeout = new CancellationTokenSource(TimeSpan.FromSeconds(options.ReadTimeoutSeconds));
            using var readCts = CancellationTokenSource.CreateLinkedTokenSource(token, readTimeout.Token);

            try
            {
                bytesRead = await stream.ReadAsync(readBuffer.AsMemory(0, readBuffer.Length), readCts.Token);
            }
            catch (OperationCanceledException) when (!token.IsCancellationRequested && readTimeout.IsCancellationRequested)
            {
                // No payload arrived within read window. If peer closed socket (e.g. reader power cut), flip to No Link.
                if (IsSocketDisconnected(client))
                {
                    Status = "No Link";
                    LastCheck = DateTime.Now.ToString("HH:mm:ss");
                    break;
                }

                LastCheck = DateTime.Now.ToString("HH:mm:ss");
                Status = "Connected";
                continue;
            }

            if (bytesRead <= 0) break;

            var chunk = readBuffer.AsSpan(0, bytesRead);
            var rawAscii = Encoding.ASCII.GetString(chunk).Trim();
            var rawUtf8 = Encoding.UTF8.GetString(chunk).Trim();
            var rawUtf16Le = Encoding.Unicode.GetString(chunk).Trim();
            var rawUtf16Be = Encoding.BigEndianUnicode.GetString(chunk).Trim();
            var rawHex = Convert.ToHexString(chunk);
            var payload = string.Join("|", new[] { rawAscii, rawUtf8, rawUtf16Le, rawUtf16Be, rawHex }
                .Where(part => !string.IsNullOrWhiteSpace(part)));

            var epcCandidates = ExtractEpcCandidates(payload).ToList();
            MonitorConnectorRuntime.AppendRuntimeLog($"Read {bytesRead} bytes for reader {ReaderId}; candidates={string.Join(",", epcCandidates)}.");
            if (epcCandidates.Count == 0) continue;

            // Choose one compact EPC token to store in the queue instead of a noisy concatenated frame.
            var epc = SelectEpcForIngress(epcCandidates);

            if (string.IsNullOrWhiteSpace(epc)) continue;

            var request = new RfidReadEventRequest(ReaderId, null, epc, null, null, LocationCode, DateTime.UtcNow);
            try
            {
                await MonitorConnectorRuntime.EnqueueIngressAsync(connectionString, request, options, payload, token);
            }
            catch (OperationCanceledException) when (!token.IsCancellationRequested)
            {
                // Ignore transient enqueue timeout/cancel and keep socket session alive.
            }
            catch (Exception ex)
            {
                // DB/ingress errors should not flip reader link status to red.
                MonitorConnectorRuntime.AppendRuntimeLog($"Ingress enqueue failed for reader {ReaderId}, EPC {epc}: {ex.GetType().Name}: {ex.Message}");
            }

            TotalReads++;
            LastCheck = DateTime.Now.ToString("HH:mm:ss");
            Status = "Connected";
        }
    }

    private async Task RunWithIdtSdkAsync(CancellationToken token)
    {
        // Native SDK mode is used when the reader vendor DLL is available.
        Status = "Connecting";
        LastCheck = DateTime.Now.ToString("HH:mm:ss");

        byte comAddr = 0xFF;
        var handle = 0;
        var openResult = IdtReader18Native.OpenNetPort(Port, Ip, ref comAddr, ref handle);
        if (openResult != 0)
        {
            Status = $"No Link ({openResult:X2})";
            LastCheck = DateTime.Now.ToString("HH:mm:ss");
            return;
        }

        try
        {
            Status = "Connected";
            LastCheck = DateTime.Now.ToString("HH:mm:ss");
            var consecutiveFailures = 0;
            var lastSdkOkAt = DateTime.UtcNow;
            var lastReopenAt = DateTime.UtcNow;

            while (!token.IsCancellationRequested)
            {
                token.ThrowIfCancellationRequested();

                // Periodic re-open probe prevents stale green status when reader link drops silently.
                if (options.SdkReopenIntervalSeconds > 0
                    && DateTime.UtcNow - lastReopenAt >= TimeSpan.FromSeconds(options.SdkReopenIntervalSeconds))
                {
                    if (handle > 0)
                    {
                        _ = IdtReader18Native.CloseNetPort(handle);
                        handle = 0;
                    }

                    var reopenResult = IdtReader18Native.OpenNetPort(Port, Ip, ref comAddr, ref handle);
                    LastCheck = DateTime.Now.ToString("HH:mm:ss");

                    if (reopenResult != 0)
                    {
                        Status = $"No Link ({reopenResult:X2})";
                        break;
                    }

                    lastReopenAt = DateTime.UtcNow;
                    consecutiveFailures = 0;
                    lastSdkOkAt = DateTime.UtcNow;
                    Status = "Connected";
                }

                var epcBuffer = new byte[4096];
                var ant = 0;
                var totalLen = 0;
                var cardNum = 0;

                var ret = IdtReader18Native.Inventory_G2(ref comAddr, 0, 0, 0, epcBuffer, ref ant, ref totalLen, ref cardNum, handle);

                if (IsHealthySdkPollResult(ret))
                {
                    consecutiveFailures = 0;
                    lastSdkOkAt = DateTime.UtcNow;
                    LastCheck = DateTime.Now.ToString("HH:mm:ss");
                    Status = "Connected";

                    if (ret == 0 && cardNum > 0 && totalLen > 0)
                    {
                        foreach (var epc in ParseSdkInventory(epcBuffer, totalLen, cardNum))
                        {
                            if (string.IsNullOrWhiteSpace(epc)) continue;

                            var selectedEpc = SelectEpcForIngress(new List<string> { epc });
                            if (string.IsNullOrWhiteSpace(selectedEpc)) continue;

                            var request = new RfidReadEventRequest(ReaderId, null, selectedEpc, null, null, LocationCode, DateTime.UtcNow);
                            try
                            {
                                await MonitorConnectorRuntime.EnqueueIngressAsync(connectionString, request, options, selectedEpc, token);
                            }
                            catch (OperationCanceledException) when (!token.IsCancellationRequested)
                            {
                                // Ignore transient enqueue timeout/cancel and keep SDK session alive.
                            }
                            catch
                            {
                                // DB/ingress errors should not flip reader link status to red.
                            }

                            TotalReads++;
                            LastCheck = DateTime.Now.ToString("HH:mm:ss");
                            Status = "Connected";
                        }
                    }
                }
                else
                {
                    consecutiveFailures++;
                    LastCheck = DateTime.Now.ToString("HH:mm:ss");

                    // Reader power-off typically starts returning continuous non-zero errors.
                    if (consecutiveFailures >= options.SdkMaxConsecutiveFailures
                        && DateTime.UtcNow - lastSdkOkAt > TimeSpan.FromSeconds(options.SdkNoLinkGraceSeconds))
                    {
                        Status = "No Link";
                        break;
                    }
                }

                await Task.Delay(options.IdtInventoryIntervalMs, token);
            }
        }
        finally
        {
            if (handle > 0)
            {
                _ = IdtReader18Native.CloseNetPort(handle);
            }
        }
    }

    private static IEnumerable<string> ParseSdkInventory(byte[] buffer, int totalLen, int cardNum)
    {
        // Parse the vendor buffer format: [len][epc bytes][len][epc bytes]...
        if (totalLen <= 0 || cardNum <= 0)
        {
            yield break;
        }

        var index = 0;
        for (var i = 0; i < cardNum && index < totalLen && index < buffer.Length; i++)
        {
            var len = buffer[index];
            index++;

            if (len <= 0 || index + len > totalLen || index + len > buffer.Length)
            {
                yield break;
            }

            yield return Convert.ToHexString(buffer.AsSpan(index, len));
            index += len;
        }
    }

    private static IEnumerable<string> ExtractEpcCandidates(string raw)
    {
        // This parser tries several shapes because different devices send different frame formats.
        if (string.IsNullOrWhiteSpace(raw)) yield break;

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        static bool IsHexToken(string value) => value.All(ch => char.IsDigit(ch) || (ch >= 'A' && ch <= 'F'));

        var collected = new List<string>();

        void CollectIfValid(string candidate)
        {
            if (string.IsNullOrWhiteSpace(candidate)) return;
            var normalized = candidate.Trim().ToUpperInvariant();
            if (normalized.Length < 4 || normalized.Length % 2 != 0) return;
            if (!IsHexToken(normalized)) return;
            if (seen.Add(normalized))
            {
                collected.Add(normalized);
            }

            // If the payload includes frame bytes, keep the leading 24-char EPC candidate as a fallback.
            if (normalized.Length > 24 && normalized.StartsWith("E2", StringComparison.OrdinalIgnoreCase))
            {
                var leading24 = normalized[..24];
                if (seen.Add(leading24))
                {
                    collected.Add(leading24);
                }
            }
        }

        var tokens = raw.Split(new[] { ',', ';', '|', ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        foreach (var token in tokens)
        {
            CollectIfValid(token);
        }

        // Fallback 1: recover contiguous hex sequences from noisy payload.
        var rawUpper = raw.ToUpperInvariant();
        var matches = Regex.Matches(rawUpper, "[0-9A-F]{4,}");
        foreach (Match match in matches)
        {
            CollectIfValid(match.Value);
        }

        // Fallback 2: strip non-hex and derive common EPC windows.
        var hexOnly = new string(rawUpper.Where(ch => char.IsDigit(ch) || (ch >= 'A' && ch <= 'F')).ToArray());
        CollectIfValid(hexOnly);

        var commonLengths = new[] { 4, 8, 12, 16, 20, 24, 28, 32 };
        foreach (var len in commonLengths)
        {
            if (hexOnly.Length < len) continue;
            var maxWindows = Math.Min(4096, hexOnly.Length - len + 1);
            for (var i = 0; i < maxWindows; i++)
            {
                var window = hexOnly.Substring(i, len);
                if (window.StartsWith("E2", StringComparison.OrdinalIgnoreCase))
                {
                    CollectIfValid(window);
                }
            }
        }

        foreach (var candidate in collected)
        {
            yield return candidate;
        }
    }

    private static bool IsSocketDisconnected(TcpClient client)
    {
        try
        {
            var socket = client.Client;
            return socket.Poll(1_000, SelectMode.SelectRead) && socket.Available == 0;
        }
        catch
        {
            return true;
        }
    }

    private static bool IsHealthySdkPollResult(int ret)
    {
        // Reader18 SDK commonly returns 0x30 when command succeeds but no tag is currently present.
        return ret == 0 || ret == 0x30;
    }

    private string SelectEpcForIngress(List<string> epcCandidates)
    {
        if (epcCandidates.Count == 0) return string.Empty;

        // Prefer the smallest valid token first so we do not persist a full noisy frame.
        var normalizedCandidates = epcCandidates
            .Where(token => !string.IsNullOrWhiteSpace(token))
            .Select(token => token.Trim().ToUpperInvariant())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();

        // Prefer canonical registered token so framed payloads are stored as real EPC.
        var canonicalAllowlisted = normalizedCandidates
            .Select(resolveAllowlistedEpcToken)
            .Where(token => !string.IsNullOrWhiteSpace(token))
            .Select(token => token!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .OrderByDescending(token => token.Length)
            .FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(canonicalAllowlisted))
        {
            return canonicalAllowlisted;
        }

        // If allowlist is not yet available, choose standard EPC lengths first.
        foreach (var preferredLength in new[] { 24, 20, 16, 12, 8, 4 })
        {
            var preferred = normalizedCandidates.FirstOrDefault(token => token.Length == preferredLength);
            if (!string.IsNullOrWhiteSpace(preferred))
            {
                return preferred;
            }
        }

        var compact = normalizedCandidates
            .Where(token => token.Length <= 64)
            .OrderByDescending(token => token.Length)
            .FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(compact))
        {
            return compact;
        }

        // Last fallback: keep first parsed token when everything is oversized/noisy.
        return normalizedCandidates[0];
    }
}

// Small DTOs keep the connector code readable and avoid passing long parameter lists around.
public sealed record FixedReaderMapping(string ReaderId, string? LocationCode, string? LocationDisplay, string Ip, int Port, int ConfiguredPort);
public sealed record RfidReadEventRequest(string ReaderId, string? RfidTagId, string? EpcNumber, string? ArmyNumber, string? SignalStrength, string? LocationCode, DateTime? ReadAt);
public sealed record RuntimeSnapshot(string ReaderId, string LocationCode, string Ip, int Port, string Status, string LastCheck, long TotalReads);

// Runtime knobs are centralized here so operators can tweak behavior from appsettings.json.
public sealed class ConnectorRuntimeOptions
{
    public int SyncIntervalSeconds { get; init; } = 10;
    public int ReconnectDelaySeconds { get; init; } = 3;
    public int ConnectTimeoutSeconds { get; init; } = 5;
    public int ReadTimeoutSeconds { get; init; } = 20;
    public int DeduplicationWindowSeconds { get; init; } = 1;
    public bool UseIdtSdk { get; init; } = true;
    public int IdtInventoryIntervalMs { get; init; } = 300;
    public int SdkMaxConsecutiveFailures { get; init; } = 12;
    public int SdkNoLinkGraceSeconds { get; init; } = 45;
    public int SdkReopenIntervalSeconds { get; init; } = 20;
    public bool FilterOnlyRegisteredEpc { get; init; } = true;
    public int SameStateCooldownSeconds { get; init; } = 300;
    public int TaggedEpcRefreshSeconds { get; init; } = 30;
    public int TcpReadBufferBytes { get; init; } = 4096;
    public string TcpConnectionMode { get; init; } = "Client";
}

// Native P/Invoke bindings for the vendor DLL used in SDK mode.
internal static class IdtReader18Native
{
    [DllImport("UHFReader18.dll", CallingConvention = CallingConvention.StdCall, CharSet = CharSet.Ansi)]
    internal static extern int OpenNetPort(int port, string ipAddress, ref byte comAddr, ref int frmHandle);

    [DllImport("UHFReader18.dll", CallingConvention = CallingConvention.StdCall)]
    internal static extern int CloseNetPort(int frmHandle);

    [DllImport("UHFReader18.dll", CallingConvention = CallingConvention.StdCall)]
    internal static extern int Inventory_G2(ref byte comAddr, byte adrTid, byte lenTid, byte tidFlag, [Out] byte[] epcLenAndEpc, ref int ant, ref int totalLen, ref int cardNum, int frmHandle);
}
