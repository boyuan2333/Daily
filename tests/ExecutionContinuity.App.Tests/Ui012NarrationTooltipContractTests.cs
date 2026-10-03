using Xunit;

namespace ExecutionContinuity.App.Tests;

/// <summary>
/// UI-012 执行契约：12 条旁白从可见文案降级为悬停提示（ToolTip），
/// 承诺句（捕捉抽屉）保持可见；被触碰的字符串全部走 T("中文","English")。
/// 依据：.ui-review/ui012/deletion-proposal.md §七。
/// </summary>
public sealed class Ui012NarrationTooltipContractTests
{
    private static readonly string Root = Path.GetFullPath(
        Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", ".."));

    private static string MainWindowXaml =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml"));

    private static string MainWindowCode =>
        File.ReadAllText(Path.Combine(Root, "src", "ExecutionContinuity.App", "MainWindow.xaml.cs"));

    [Fact]
    public void Removed_narration_text_blocks_no_longer_exist_in_xaml_or_get_visible_text_assigned()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // §一：被移除的旁白控件与运行时可见赋值。
        Assert.DoesNotContain("x:Name=\"PlanningSubtitleText\"", xaml);
        Assert.DoesNotContain("x:Name=\"TaskFlowsDescriptionText\"", xaml);
        Assert.DoesNotContain("x:Name=\"ReviewDescriptionText\"", xaml);
        Assert.DoesNotContain("x:Name=\"ArchiveDescriptionText\"", xaml);
        Assert.DoesNotContain("x:Name=\"ArchivePlaceholderText\"", xaml);
        Assert.DoesNotContain("x:Name=\"LanguageDescriptionText\"", xaml);
        Assert.DoesNotContain("PlanningSubtitleText.Text =", code);
        Assert.DoesNotContain("TaskFlowsDescriptionText.Text =", code);
        Assert.DoesNotContain("ReviewDescriptionText.Text =", code);
        Assert.DoesNotContain("ArchiveDescriptionText.Text =", code);
        Assert.DoesNotContain("ArchivePlaceholderText.Text =", code);
        Assert.DoesNotContain("LanguageDescriptionText.Text =", code);

        // XAML 里不再有任何一条旁白字面量（全部移入代码 ToolTip）。
        Assert.DoesNotContain("用一句话记录卡点。", xaml);
        Assert.DoesNotContain("准备好后，可规划下一条执行路线", xaml);
        Assert.DoesNotContain("恢复只移出归档", xaml);
        Assert.DoesNotContain("当前版本会在路线和收件箱条目中显示归档状态。", xaml);
        Assert.DoesNotContain("可复用的一组步骤；开始整组后生成一条路线。", xaml);
        Assert.DoesNotContain("回顾：只读的历史时间线", xaml);

        // 状态栏旁白不再是可见反馈：原句从 ShowStatus 中移除。
        Assert.DoesNotContain("ShowStatus(\"补全已准备的步骤并添加后", code);
        Assert.DoesNotContain("ShowStatus(\"此 MVP 会保留已保存路线的步骤", code);
    }

    [Fact]
    public void Every_touched_narration_has_a_non_empty_english_tooltip_via_t()
    {
        var code = MainWindowCode;

        // 设置 - 语言（§六 #3）：悬停全句 + 可见短注「只改界面」。
        Assert.Contains("SetToolTip(LanguageTitleText", code);
        Assert.Contains("T(\"只改界面\", \"UI only\")", code);
        Assert.Contains("\"The interface language changes immediately. Routes, steps, notes, and raw captures stay exactly as written.\"", code);

        // 归档（§六 #2/#4）：两句并入「归档」标题悬停。
        Assert.Contains("SetToolTip(ArchiveTitleText", code);
        Assert.Contains("\"Archived items are retained and can be restored while planning. This build marks archive state on routes and inbox entries.\"", code);

        // 捕捉承诺（§六 #5，保持可见）：可见句 + 标记悬停都走 T()。
        Assert.Contains("T(\"这不会改变当前路线或当前动作。\", \"This won't change the current route or the current action.\")", code);
        Assert.Contains("SetToolTip(CapturePromiseMarker", code);
        Assert.Contains("\"Capture only saves one idea to the inbox; it never interrupts the current route.\"", code);

        // §一 剩余旁白 → 各自标题/输入框的悬停。
        Assert.Contains("SetToolTip(PlanningTitleText, T(\"管理\", \"Manage\"))", code);
        Assert.Contains("SetToolTip(TaskFlowsTitleText", code);
        Assert.Contains("\"A reusable set of steps; starting the group creates one route.\"", code);
        Assert.Contains("SetToolTip(ReviewTitleText", code);
        Assert.Contains("\"Review: a read-only timeline of recorded facts, newest first.\"", code);
        Assert.Contains("SetToolTip(NoActiveInfoMarker", code);
        Assert.Contains("\"When ready, plan the next execution route or capture an idea that just came up.\"", code);
        Assert.Contains("SetToolTip(BlockInput", code);
        Assert.Contains("\"Describe what is blocking you in one sentence.\"", code);

        // 路线详情空态（§一 #4）。
        Assert.Contains("\"Editing, making current, and archiving all start from the detail view.\"", code);

        // 转路线保存按钮（§一 #5）：缩短句挂悬停。
        Assert.Contains("SetToolTip(SaveRouteButton, T(", code);
        Assert.Contains("\"Complete and add the steps, then save the converted route.\"", code);

        // §三 #2：可见状态缩短，全句挂在编辑态的「移除步骤」按钮。
        Assert.Contains("T(\"此 MVP 不支持删除已保存的步骤。\", \"This MVP does not support deleting saved steps.\")", code);
        Assert.Contains("\"This MVP keeps the steps of saved routes; deletion must be handled explicitly in planning.\"", code);
    }

    [Fact]
    public void Keep_strings_validation_destructive_status_and_empty_states_still_exist()
    {
        var xaml = MainWindowXaml;
        var code = MainWindowCode;

        // 校验错误（§二 #3）。
        Assert.Contains("需要路线标题和至少一个已准备的步骤。", code);
        Assert.Contains("每个步骤都需要动作、完成标准和边界。", code);

        // 破坏性确认（§二 #1）。
        Assert.Contains("这会清除当前正在编辑的步骤内容", code);

        // 状态反馈（§二 #7 / §六）。
        Assert.Contains("返回点已保存。", code);
        Assert.Contains("动作已完成。", code);
        Assert.Contains("路线已归档。", code);
        Assert.Contains("路线已恢复。", code);
        Assert.Contains("想法已保存。", code);
        Assert.Contains("想法已归档。", code);
        Assert.Contains("想法已恢复。", code);
        Assert.Contains("整理内容已保存。", code);

        // 空态（§二 #9 / §六）。
        Assert.Contains("当前没有正在执行的路线", xaml);
        Assert.Contains("没有已归档路线。", code);
        Assert.Contains("没有已归档收件箱条目。", code);

        // 捕捉承诺保持可见（§七 #3：不靠悬停也能看到）。
        Assert.Contains("x:Name=\"CapturePromiseText\"", xaml);
        Assert.Contains("CapturePromiseText.Text = T(", code);

        // 语言旁白留下的可见短注。
        Assert.Contains("x:Name=\"LanguageNoteText\"", xaml);
    }
}
