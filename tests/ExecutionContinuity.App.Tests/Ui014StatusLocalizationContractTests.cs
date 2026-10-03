using System.Text.RegularExpressions;
using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-014 契约：剩余硬编码中文消息串全部走 T("中文","English")，且英文非空；
/// UI-010 收尾：#2F5D43（非主操作的深绿）从 MainWindow.xaml 彻底移除。
/// 依据：任务 UI-014 / UI-010 收尾。
/// </summary>
public sealed class Ui014StatusLocalizationContractTests
{
    private static readonly string Root = Path.GetFullPath(
        Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

    [Fact]
    public void Localized_status_messages_have_exact_non_empty_english_via_t()
    {
        var code = MainWindowCode;

        // 校验错误 / 状态反馈（UI-014 指定英文）。
        Assert.Contains("T(\"需要路线标题和至少一个已准备的步骤。\", \"A route title and at least one prepared step are required.\")", code);
        Assert.Contains("T(\"每个步骤都需要动作、完成标准和边界。\", \"Every step needs an action, a completion standard, and a boundary.\")", code);
        Assert.Contains("T(\"此 MVP 不支持删除已保存的步骤。\", \"This MVP does not support deleting saved steps.\")", code);
        Assert.Contains("T(\"所选路线不可用。\", \"The selected route is not available.\")", code);
        Assert.Contains("T(\"未做任何更改。\", \"No changes were made.\")", code);
    }

    [Fact]
    public void Capture_drawer_and_other_unhandled_literals_are_localized_in_apply_language()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // 捕捉抽屉标题与输入占位（UI-014 指定）。
        Assert.Contains("x:Name=\"CaptureDrawerTitleText\"", xaml);
        Assert.Contains("CaptureDrawerTitleText.Text = T(\"捕捉想法\", \"Capture idea\")", code);
        Assert.Contains("CaptureInput.PlaceholderText = T(", code);
        Assert.Contains("\"Write down an idea", code);

        // 引导卡片字段标签（扫描发现：此前未处理）。
        Assert.Contains("x:Name=\"CompletionStandardLabelText\"", xaml);
        Assert.Contains("x:Name=\"BoundaryLabelText\"", xaml);
        Assert.Contains("CompletionStandardLabelText.Text = T(\"完成标准\", \"Completion standard\")", code);
        Assert.Contains("BoundaryLabelText.Text = T(\"边界\", \"Boundary\")", code);

        // 其余未处理的占位符（扫描发现）。
        Assert.Contains("BlockInput.PlaceholderText = T(\"一句话即可\", \"One sentence is enough\")", code);
        Assert.Contains("PauseNoteInput.PlaceholderText = T(\"可选的暂停备注\", \"Optional pause note\")", code);
        Assert.Contains("RouteTitleInput.PlaceholderText = T(\"路线标题\", \"Route title\")", code);
        Assert.Contains("RouteActionInput.PlaceholderText = T(\"第一个可执行动作\", \"First executable action\")", code);
        Assert.Contains("CompletionStandardInput.PlaceholderText = T(\"完成标准\", \"Completion standard\")", code);
        Assert.Contains("DoNotDoInput.PlaceholderText = T(\"不要做什么\", \"What not to do\")", code);
        Assert.Contains("FallbackActionInput.PlaceholderText = T(\"可选的预设备选动作\", \"Optional prepared fallback action\")", code);
    }

    [Fact]
    public void No_remaining_show_status_with_hard_coded_chinese_literal()
    {
        var code = MainWindowCode;

        // ShowStatus( 后紧跟的字面量（含插值串）中不得再出现中文字符；
        // 所有中文字面量都必须包在 T(...) 内。
        var matches = Regex.Matches(code, "ShowStatus\\(\\s*\\$?\"[^\"]*[\\u4e00-\\u9fff]");
        Assert.Empty(matches);
    }

    [Fact]
    public void Ui010_leftover_accent_green_is_gone_from_xaml()
    {
        var xaml = MainWindowXaml;

        // UI-010 收尾：非主操作的深绿 #2F5D43 不得再出现。
        Assert.DoesNotContain("#2F5D43", xaml);

        // 语言设置当前值改用主文字色（不引入新颜色）。
        Assert.Contains("x:Name=\"LanguageCurrentText\"", xaml);
        Assert.Contains("#3A3A38", xaml);
    }

    [Fact]
    public void Keep_strings_still_exist_after_localization()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // 中文原文仍在（T 的第一个参数 / XAML 默认值），未删除任何消息。
        Assert.Contains("需要路线标题和至少一个已准备的步骤。", code);
        Assert.Contains("每个步骤都需要动作、完成标准和边界。", code);
        Assert.Contains("所选路线不可用。", code);
        Assert.Contains("未做任何更改。", code);

        // 捕捉抽屉中文默认值仍在 XAML（与现有 ApplyLanguage 覆盖模式一致）。
        Assert.Contains("Text=\"捕捉想法\"", xaml);
        Assert.Contains("PlaceholderText=\"写下想法", xaml);

        // 破坏性确认未动。
        Assert.Contains("这会清除当前正在编辑的步骤内容", code);
    }
}
