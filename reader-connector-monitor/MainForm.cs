using Microsoft.Extensions.Configuration;
using Microsoft.Data.SqlClient;

namespace ReaderConnectorMonitor;

public sealed class MainForm : Form
{
    private readonly DataGridView _grid = new();
    private readonly Label _statusLabel = new();
    private readonly Button _refreshButton = new();
    private readonly System.Windows.Forms.Timer _timer = new();
    private readonly MonitorConnectorRuntime _runtime;

    public MainForm()
    {
        var config = new ConfigurationBuilder()
            .SetBasePath(AppContext.BaseDirectory)
            .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
            .Build();

        var connectionString = config.GetConnectionString("DefaultConnection")
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection is missing in appsettings.json.");
        ValidateRequiredDatabaseConnection(connectionString);

        var refreshSeconds = Math.Max(2, config.GetValue<int>("Monitor:RefreshSeconds", 5));
        var runtimeOptions = new ConnectorRuntimeOptions
        {
            SyncIntervalSeconds = Math.Max(2, config.GetValue<int>("Connector:SyncIntervalSeconds", 10)),
            ReconnectDelaySeconds = Math.Max(1, config.GetValue<int>("Connector:ReconnectDelaySeconds", 3)),
            ConnectTimeoutSeconds = Math.Max(2, config.GetValue<int>("Connector:ConnectTimeoutSeconds", 5)),
            ReadTimeoutSeconds = Math.Max(5, config.GetValue<int>("Connector:ReadTimeoutSeconds", 20)),
            DeduplicationWindowSeconds = Math.Max(1, config.GetValue<int>("Connector:DeduplicationWindowSeconds", 1)),
            UseIdtSdk = config.GetValue<bool>("Connector:UseIdtSdk", true),
            IdtInventoryIntervalMs = Math.Max(100, config.GetValue<int>("Connector:IdtInventoryIntervalMs", 300)),
            SdkMaxConsecutiveFailures = Math.Max(3, config.GetValue<int>("Connector:SdkMaxConsecutiveFailures", 12)),
            SdkNoLinkGraceSeconds = Math.Max(10, config.GetValue<int>("Connector:SdkNoLinkGraceSeconds", 45)),
            SdkReopenIntervalSeconds = Math.Max(0, config.GetValue<int>("Connector:SdkReopenIntervalSeconds", 20)),
            FilterOnlyRegisteredEpc = config.GetValue<bool>("Connector:FilterOnlyRegisteredEpc", true),
            SameStateCooldownSeconds = Math.Max(1, config.GetValue<int>("Connector:SameStateCooldownSeconds", 300)),
            TaggedEpcRefreshSeconds = Math.Max(5, config.GetValue<int>("Connector:TaggedEpcRefreshSeconds", 30)),
            TcpReadBufferBytes = Math.Max(256, config.GetValue<int>("Connector:TcpReadBufferBytes", 4096)),
            TcpConnectionMode = config.GetValue<string>("Connector:TcpConnectionMode") ?? "Client"
        };

        _runtime = new MonitorConnectorRuntime(connectionString, runtimeOptions);

        Text = "RFID Fixed Reader Monitor + Connector";
        StartPosition = FormStartPosition.CenterScreen;
        Width = 776;
        Height = 776;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        MinimizeBox = true;

        BuildUi();

        _timer.Interval = refreshSeconds * 1000;
        _timer.Tick += (_, _) => RefreshView();

        Shown += (_, _) =>
        {
            _runtime.Start();
            RefreshView();
            _timer.Start();
        };

        FormClosing += (_, _) =>
        {
            _timer.Stop();
            _runtime.Dispose();
        };
    }

    private void BuildUi()
    {
        var top = new Panel
        {
            Dock = DockStyle.Top,
            Height = 48,
            Padding = new Padding(8)
        };

        _statusLabel.Dock = DockStyle.Fill;
        _statusLabel.TextAlign = ContentAlignment.MiddleLeft;
        _statusLabel.Text = "Loading reader status...";

        _refreshButton.Text = "Refresh";
        _refreshButton.Width = 90;
        _refreshButton.Dock = DockStyle.Right;
        _refreshButton.Click += (_, _) => RefreshView();

        top.Controls.Add(_statusLabel);
        top.Controls.Add(_refreshButton);

        _grid.Dock = DockStyle.Fill;
        _grid.ReadOnly = true;
        _grid.AllowUserToAddRows = false;
        _grid.AllowUserToDeleteRows = false;
        _grid.AllowUserToResizeRows = false;
        _grid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
        _grid.AutoGenerateColumns = false;
        _grid.RowHeadersVisible = false;
        _grid.BackgroundColor = Color.White;
        _grid.DefaultCellStyle.SelectionBackColor = Color.White;
        _grid.DefaultCellStyle.SelectionForeColor = Color.Black;

        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "ReaderId", HeaderText = "Reader ID", DataPropertyName = "ReaderId", Width = 90 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Location", HeaderText = "Location", DataPropertyName = "LocationCode", Width = 90 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Ip", HeaderText = "IP", DataPropertyName = "Ip", Width = 130 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Port", HeaderText = "Port", DataPropertyName = "Port", Width = 60 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Status", HeaderText = "Comm", DataPropertyName = "CommText", Width = 85 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Checked", HeaderText = "Last Check", DataPropertyName = "LastCheck", Width = 100 });
        _grid.Columns.Add(new DataGridViewTextBoxColumn { Name = "Reads", HeaderText = "Reads", DataPropertyName = "TotalReads", Width = 70 });

        _grid.CellFormatting += GridOnCellFormatting;

        Controls.Add(_grid);
        Controls.Add(top);
    }

    private void GridOnCellFormatting(object? sender, DataGridViewCellFormattingEventArgs e)
    {
        if (_grid.Columns[e.ColumnIndex].Name is not "Ip") return;

        var row = _grid.Rows[e.RowIndex].DataBoundItem as ReaderStatusRow;
        if (row is null) return;

        if (row.IsConnected)
        {
            e.CellStyle.BackColor = Color.FromArgb(207, 255, 207);
            e.CellStyle.ForeColor = Color.FromArgb(10, 97, 10);
        }
        else
        {
            e.CellStyle.BackColor = Color.FromArgb(255, 220, 220);
            e.CellStyle.ForeColor = Color.FromArgb(138, 0, 0);
        }
    }

    private void RefreshView()
    {
        var rows = _runtime.GetSnapshot()
            .Select(x => new ReaderStatusRow(
                x.ReaderId,
                x.LocationCode,
                x.Ip,
                x.Port,
                string.Equals(x.Status, "Connected", StringComparison.OrdinalIgnoreCase),
                x.Status,
                x.LastCheck,
                x.TotalReads))
            .OrderBy(x => x.ReaderId)
            .ToList();

        _grid.DataSource = rows;
        _grid.ClearSelection();

        var ok = rows.Count(x => x.IsConnected);
        var fail = rows.Count - ok;
        _statusLabel.Text = $"Total: {rows.Count} | Connected: {ok} | Not Reachable: {fail} | Single EXE Mode";
    }

    private static void ValidateRequiredDatabaseConnection(string connectionString)
    {
        var builder = new SqlConnectionStringBuilder(connectionString);
        var database = builder.InitialCatalog?.Trim() ?? string.Empty;
        var dataSource = builder.DataSource?.Trim() ?? string.Empty;

        if (!database.Equals("RfidFMSDb", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("ConnectionStrings:DefaultConnection must target database 'RfidFMSDb'.");
        }

        if (!dataSource.Equals("localhost", StringComparison.OrdinalIgnoreCase)
            && !dataSource.StartsWith("localhost,", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("ConnectionStrings:DefaultConnection must use server 'localhost'.");
        }
    }
}

public sealed record ReaderStatusRow(string ReaderId, string LocationCode, string Ip, int Port, bool IsConnected, string CommText, string LastCheck, long TotalReads);
