using System.Diagnostics;
using System.IO;
using Path = System.IO.Path;
using System.Reflection;
using System.Text;
using System.Runtime.InteropServices;
using System.Windows.Interop;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Shapes;
using Microsoft.Win32;

namespace SaifCord.Setup;

public partial class MainWindow : Window
{
    private readonly List<Rectangle> _cells = [];
    private Point _mouse;
    private bool _animationEnabled = true;
    private bool _busy;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += (_, _) => BuildGrid();
        SourceInitialized += (_, _) => ApplyNativeDarkTitleBar();
        SizeChanged += (_, _) => BuildGrid();
        MouseMove += (_, e) => _mouse = e.GetPosition(GridCanvas);
        CompositionTarget.Rendering += AnimateGrid;
        Log("مرحباً بك في مثبّت SaifCord المستقل.");
        Log("اختر نسخة Discord، ثم اختر تثبيت أو إصلاح أو إزالة.");
        Log("يدعم المثبّت Stable وPTB وCanary والمسارات المخصصة.");
    }

    private static string PayloadDirectory =>
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SaifCord", "InstallerPayload");

    private string SelectedBranch =>
        (ClientVersionBox.SelectedItem as ComboBoxItem)?.Tag?.ToString() ?? "stable";

    private string SelectedInstallPath => InstallPathBox.Text.Trim();

    [DllImport("dwmapi.dll", PreserveSig = true)]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int valueSize);

    private void ApplyNativeDarkTitleBar()
    {
        var hwnd = new WindowInteropHelper(this).Handle;
        if (hwnd == IntPtr.Zero) return;

        var darkMode = 1;
        _ = DwmSetWindowAttribute(hwnd, 20, ref darkMode, sizeof(int));
        _ = DwmSetWindowAttribute(hwnd, 19, ref darkMode, sizeof(int));

        var captionColor = 0x00180D08;
        var textColor = 0x00F3F7F2;
        _ = DwmSetWindowAttribute(hwnd, 35, ref captionColor, sizeof(int));
        _ = DwmSetWindowAttribute(hwnd, 36, ref textColor, sizeof(int));
    }

    private void BuildGrid()
    {
        GridCanvas.Children.Clear();
        _cells.Clear();
        const double step = 38;
        for (double y = 0; y < ActualHeight + step; y += step)
        for (double x = 0; x < ActualWidth + step; x += step)
        {
            var square = new Rectangle
            {
                Width = 2,
                Height = 2,
                RadiusX = 0.5,
                RadiusY = 0.5,
                Fill = new SolidColorBrush(Color.FromRgb(57, 123, 255)),
                Opacity = 0.12
            };
            Canvas.SetLeft(square, x);
            Canvas.SetTop(square, y);
            GridCanvas.Children.Add(square);
            _cells.Add(square);
        }
    }

    private void AnimateGrid(object? sender, EventArgs e)
    {
        if (!_animationEnabled || !IsLoaded) return;
        foreach (var cell in _cells)
        {
            var x = Canvas.GetLeft(cell) + 1;
            var y = Canvas.GetTop(cell) + 1;
            var distance = Math.Sqrt(Math.Pow(x - _mouse.X, 2) + Math.Pow(y - _mouse.Y, 2));
            var influence = Math.Max(0, 1 - distance / 190);
            cell.Opacity = 0.08 + influence * 0.62;
            var size = 2 + influence * 3;
            cell.Width = size;
            cell.Height = size;
        }
    }

    private void Log(string message)
    {
        LogBox.AppendText($"[{DateTime.Now:HH:mm:ss}] {message}{Environment.NewLine}");
        LogBox.ScrollToEnd();
    }

    private async Task SetBusy(bool busy)
    {
        _busy = busy;
        InstallButton.IsEnabled = RepairButton.IsEnabled = UninstallButton.IsEnabled = KillButton.IsEnabled = CleanupClientsButton.IsEnabled = !busy;
        ClientVersionBox.IsEnabled = BrowsePathButton.IsEnabled = InstallPathBox.IsEnabled = !busy;
        ActivityBar.IsIndeterminate = busy;
        await Task.CompletedTask;
    }

    private async Task<bool> ConfirmDiscordClose()
    {
        var answer = MessageBox.Show(
            "سيتم إغلاق نسخة Discord المحددة فقط. احفظ عملك أولاً. هل تريد المتابعة؟",
            "تأكيد إغلاق Discord", MessageBoxButton.YesNo, MessageBoxImage.Warning);
        return answer == MessageBoxResult.Yes;
    }

    private string[] GetTargetProcessNames()
    {
        return SelectedBranch switch
        {
            "ptb" => ["DiscordPTB"],
            "canary" => ["DiscordCanary"],
            "custom" => ["Discord", "DiscordPTB", "DiscordCanary"],
            _ => ["Discord"]
        };
    }

    private bool IsTargetProcess(Process process)
    {
        if (SelectedBranch != "custom") return true;
        if (string.IsNullOrWhiteSpace(SelectedInstallPath)) return false;

        try
        {
            var executable = process.MainModule?.FileName;
            if (string.IsNullOrWhiteSpace(executable)) return false;
            var selected = Path.GetFullPath(SelectedInstallPath)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
            if (string.Equals(Path.GetFileName(selected), "resources", StringComparison.OrdinalIgnoreCase))
                selected = Directory.GetParent(selected)?.FullName ?? selected;
            return executable.StartsWith(selected + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)
                || string.Equals(Path.GetDirectoryName(executable)?.TrimEnd(Path.DirectorySeparatorChar), selected, StringComparison.OrdinalIgnoreCase);
        }
        catch { return false; }
    }

    private IEnumerable<Process> GetTargetProcesses()
    {
        foreach (var name in GetTargetProcessNames())
        {
            foreach (var process in Process.GetProcessesByName(name))
            {
                if (IsTargetProcess(process)) yield return process;
                else process.Dispose();
            }
        }
    }

    private async Task CloseDiscordProcesses()
    {
        var processes = GetTargetProcesses().ToList();
        foreach (var process in processes)
        {
            try
            {
                if (process.MainWindowHandle != IntPtr.Zero)
                    process.CloseMainWindow();
            }
            catch { }
        }

        await Task.Delay(1800);
        foreach (var process in processes)
        {
            try
            {
                if (!process.HasExited)
                    process.Kill(entireProcessTree: true);
            }
            catch (Exception ex)
            {
                Log($"تعذّر إغلاق إحدى عمليات Discord: {ex.Message}");
            }
            finally { process.Dispose(); }
        }
    }

    private static void ExtractPayload()
    {
        Directory.CreateDirectory(PayloadDirectory);
        var assembly = Assembly.GetExecutingAssembly();
        var names = new[]
        {
            ("SaifCord.Payload.node.exe", "node.exe"),
            ("SaifCord.Payload.install.mjs", "install.mjs"),
            ("SaifCord.Payload.asar.mjs", "asar.mjs"),
            ("SaifCord.Payload.saifcord.asar", "saifcord.asar")
        };

        foreach (var (resource, file) in names)
        {
            using var input = assembly.GetManifestResourceStream(resource)
                ?? throw new FileNotFoundException($"ملف المثبّت المضمّن غير موجود: {resource}");
            var destination = Path.Combine(PayloadDirectory, file);
            using var output = File.Create(destination);
            input.CopyTo(output);
        }
    }

    private async Task RunInstaller(bool uninstall, bool cleanupClients = false)
    {
        if (_busy) return;

        var branch = SelectedBranch;
        // A path left in the box from a previous Custom selection must never
        // override Stable/PTB/Canary when the user switches branches.
        var selectedPath = branch == "custom" ? SelectedInstallPath : "";
        if (branch == "custom" && string.IsNullOrWhiteSpace(selectedPath))
        {
            Log("اختر مجلد Discord أولاً عند استخدام المسار المخصص.");
            MessageBox.Show("حدد مجلد تثبيت Discord قبل المتابعة.", "المسار مطلوب",
                MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }
        if (!string.IsNullOrWhiteSpace(selectedPath) && !Directory.Exists(selectedPath))
        {
            Log("المسار المحدد غير موجود: " + selectedPath);
            MessageBox.Show("المجلد المحدد غير موجود. تأكد من المسار وحاول مرة ثانية.",
                "مسار غير صحيح", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        if (!await ConfirmDiscordClose()) return;

        await SetBusy(true);
        try
        {
            Log($"النسخة المختارة: {branch.ToUpperInvariant()}");
            Log(string.IsNullOrWhiteSpace(selectedPath)
                ? "سيتم البحث عن مسار النسخة تلقائياً."
                : "المسار المحدد: " + selectedPath);
            Log(cleanupClients ? "بدء إزالة ملفات العملاء الإضافية..." : uninstall ? "بدء إزالة SaifCord واستعادة Discord..." : "بدء تجهيز ملفات SaifCord...");
            await CloseDiscordProcesses();
            ExtractPayload();

            var node = Path.Combine(PayloadDirectory, "node.exe");
            var script = Path.Combine(PayloadDirectory, "install.mjs");
            var start = new ProcessStartInfo(node)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = PayloadDirectory,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };
            start.ArgumentList.Add(script);
            start.ArgumentList.Add("--branch");
            start.ArgumentList.Add(branch);
            if (!string.IsNullOrWhiteSpace(selectedPath))
            {
                start.ArgumentList.Add("--path");
                start.ArgumentList.Add(selectedPath);
            }
            if (uninstall) start.ArgumentList.Add("--uninstall");
            if (cleanupClients) start.ArgumentList.Add("--cleanup-clients");

            using var process = new Process { StartInfo = start };
            process.OutputDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) Dispatcher.Invoke(() => Log(e.Data)); };
            process.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) Dispatcher.Invoke(() => Log("خطأ: " + e.Data)); };
            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();
            await process.WaitForExitAsync();

            if (process.ExitCode == 0)
            {
                Log(cleanupClients ? "اكتملت إزالة ملفات العملاء المحددة." : uninstall ? "اكتملت الإزالة واستعادة Discord الأصلي." : "اكتمل تثبيت SaifCord بنجاح.");
                MessageBox.Show(cleanupClients ? "تمت إزالة ملفات العملاء التي اخترتها." : uninstall ? "تمت إزالة SaifCord واستعادة Discord." : "تم تثبيت SaifCord. افتح نسخة Discord المختارة لتطبيق التغييرات.",
                    "SaifCord", MessageBoxButton.OK, MessageBoxImage.Information);
            }
            else
            {
                Log($"انتهت العملية برمز خطأ {process.ExitCode}. راجع سجل المثبّت.");
                MessageBox.Show("لم تكتمل العملية. راجع سجل العمليات لمعرفة السبب.", "تعذّر إكمال العملية",
                    MessageBoxButton.OK, MessageBoxImage.Error);
            }
        }
        catch (Exception ex)
        {
            Log("فشل: " + ex.Message);
            MessageBox.Show(ex.Message, "خطأ في المثبّت", MessageBoxButton.OK, MessageBoxImage.Error);
        }
        finally
        {
            await SetBusy(false);
        }
    }

    private async void InstallButton_Click(object sender, RoutedEventArgs e) => await RunInstaller(false);

    private async void RepairButton_Click(object sender, RoutedEventArgs e)
    {
        if (MessageBox.Show("سيُعاد تطبيق ملفات SaifCord على نسخة Discord المحددة فقط. هل تريد المتابعة؟",
            "إصلاح SaifCord", MessageBoxButton.YesNo, MessageBoxImage.Question) == MessageBoxResult.Yes)
            await RunInstaller(false);
    }

    private async void UninstallButton_Click(object sender, RoutedEventArgs e) => await RunInstaller(true);

    private async void CleanupClientsButton_Click(object sender, RoutedEventArgs e)
    {
        if (SelectedBranch != "stable")
        {
            Log("ملفات Vencord وBetterDiscord وOpenAsar مشتركة في مجلد بيانات المستخدم؛ اختر Discord Stable حتى لا نحذف بيانات قد تستخدمها نسخة Stable.");
            MessageBox.Show("ملفات العملاء الإضافية موجودة في مجلد بيانات مشترك.\nاختر Discord Stable لتنفيذ التنظيف، حتى لا تتأثر إضافات نسخة Stable أثناء العمل على Canary أو PTB.",
                "اختر Discord Stable", MessageBoxButton.OK, MessageBoxImage.Warning);
            return;
        }

        var roaming = Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);
        var candidates = new[] { "Vencord", "BetterDiscord", "OpenAsar" }
            .Select(name => new { Name = name, Path = Path.Combine(roaming, name) })
            .Where(item => Directory.Exists(item.Path) || File.Exists(item.Path))
            .ToList();

        if (candidates.Count == 0)
        {
            Log("لم يتم العثور على ملفات Vencord أو BetterDiscord أو OpenAsar.");
            MessageBox.Show("ما لقينا ملفات للعملاء الإضافيين المعروفة على هذا الجهاز.",
                "لا توجد ملفات", MessageBoxButton.OK, MessageBoxImage.Information);
            return;
        }

        var names = string.Join("\n", candidates.Select(item => "• " + item.Name));
        var answer = MessageBox.Show(
            "سيتم حذف المجلدات التالية نهائياً، بما فيها إعداداتها وبياناتها:\n\n" + names +
            "\n\nهذا الإجراء لا يمكن التراجع عنه. تأكد أن Discord Stable هو النسخة التي تريد تنظيفها. هل تتابع؟",
            "تأكيد إزالة ملفات العملاء", MessageBoxButton.YesNo, MessageBoxImage.Warning);
        if (answer != MessageBoxResult.Yes) return;

        await RunInstaller(false, cleanupClients: true);
    }

    private async void KillButton_Click(object sender, RoutedEventArgs e)
    {
        if (SelectedBranch == "custom" && string.IsNullOrWhiteSpace(SelectedInstallPath))
        {
            Log("حدد مسار النسخة المخصصة قبل محاولة إغلاقها.");
            return;
        }
        if (!await ConfirmDiscordClose()) return;
        await SetBusy(true);
        try
        {
            await CloseDiscordProcesses();
            Log("تم التعامل مع عمليات نسخة Discord المحددة فقط.");
        }
        finally { await SetBusy(false); }
    }

    private void BrowsePathButton_Click(object sender, RoutedEventArgs e)
    {
        var dialog = new OpenFolderDialog
        {
            Title = "اختر مجلد تثبيت Discord",
            Multiselect = false
        };
        if (Directory.Exists(InstallPathBox.Text))
            dialog.InitialDirectory = InstallPathBox.Text;
        if (dialog.ShowDialog(this) == true)
        {
            InstallPathBox.Text = dialog.FolderName;
            Log("تم تحديد المسار: " + dialog.FolderName);
        }
    }

    private void ClientVersionBox_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!IsLoaded) return;
        var branch = SelectedBranch;
        Log("تم اختيار نسخة " + branch.ToUpperInvariant() + ".");
        if (branch == "custom")
            Log("حدد مجلد النسخة يدوياً من زر استعراض.");
    }

    private void SettingsButton_Click(object sender, RoutedEventArgs e) => SettingsOverlay.Visibility = Visibility.Visible;

    private void CloseSettings_Click(object sender, RoutedEventArgs e)
    {
        _animationEnabled = AnimationToggle.IsChecked == true ? false : true;
        SettingsOverlay.Visibility = Visibility.Collapsed;
        Log(_animationEnabled ? "تم تفعيل حركة الخلفية." : "تم تعطيل حركة الخلفية لتقليل استهلاك الموارد.");
    }

    protected override void OnClosed(EventArgs e)
    {
        CompositionTarget.Rendering -= AnimateGrid;
        base.OnClosed(e);
    }
}