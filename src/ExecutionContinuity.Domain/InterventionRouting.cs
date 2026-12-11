namespace ExecutionContinuity.Domain;

public enum InterventionWindow
{
    Silent,
    ColdStart,
    Stall,
    Closure
}

/// <summary>
/// 可注入阈值。具体数值不是产品锁死决定；缺数据时路由结果为沉默。
/// </summary>
public sealed record InterventionThresholds(
    int StallMinutes,
    int StallEditCount,
    int StallPauseCount,
    int ClosureMinutes,
    int ColdStartActionMaxLength)
{
    // 初值仅作实现默认，可在测试中替换（方向 §11.1）。
    public static InterventionThresholds Default { get; } = new(
        StallMinutes: 45,
        StallEditCount: 3,
        StallPauseCount: 2,
        ClosureMinutes: 5,
        ColdStartActionMaxLength: 40);
}

public sealed record InterventionRoutingInput(
    bool HasActiveRoute,
    bool StepHasStarted,
    string ActionText,
    string CompletionStandard,
    int? MinutesSinceLastCompletion,
    int EditsSinceLastCompletionOnCurrentStep,
    int PauseCountOnCurrentStep,
    DateTimeOffset? JustCompletedAt,
    Guid? JustCompletedStepId,
    Guid? CurrentStepId,
    DateTimeOffset Now);

/// <summary>
/// 沉默优先的介入窗口判定。互斥顺序见方向文档 §4。
/// </summary>
public static class InterventionRouter
{
    public static InterventionWindow Decide(
        InterventionRoutingInput input,
        InterventionThresholds? thresholds = null)
    {
        var limits = thresholds ?? InterventionThresholds.Default;

        if (!input.HasActiveRoute && input.JustCompletedAt is null)
        {
            return InterventionWindow.Silent;
        }

        // 1. 稳定推进 → 沉默（压过其余）
        if (IsStableProgress(input, limits))
        {
            return InterventionWindow.Silent;
        }

        // 2. 收尾：对着刚完成的步骤，不套到新的当前步骤
        if (input.JustCompletedAt is DateTimeOffset completedAt &&
            input.JustCompletedStepId is Guid completedStepId)
        {
            var age = input.Now - completedAt;
            if (age >= TimeSpan.Zero &&
                age <= TimeSpan.FromMinutes(limits.ClosureMinutes) &&
                input.CurrentStepId != completedStepId)
            {
                return InterventionWindow.Closure;
            }
        }

        if (!input.HasActiveRoute)
        {
            return InterventionWindow.Silent;
        }

        // 3. 冷启动
        if (IsColdStart(input, limits))
        {
            return InterventionWindow.ColdStart;
        }

        // 4. 停滞
        if (IsStall(input, limits))
        {
            return InterventionWindow.Stall;
        }

        // 5. 否则沉默
        return InterventionWindow.Silent;
    }

    private static bool IsStableProgress(InterventionRoutingInput input, InterventionThresholds limits)
    {
        if (!input.HasActiveRoute || !input.StepHasStarted)
        {
            return false;
        }

        if (input.MinutesSinceLastCompletion is null)
        {
            return false;
        }

        return input.MinutesSinceLastCompletion.Value < limits.StallMinutes &&
               input.EditsSinceLastCompletionOnCurrentStep < limits.StallEditCount &&
               input.PauseCountOnCurrentStep < limits.StallPauseCount;
    }

    private static bool IsColdStart(InterventionRoutingInput input, InterventionThresholds limits)
    {
        if (input.StepHasStarted)
        {
            return false;
        }

        return string.IsNullOrWhiteSpace(input.CompletionStandard) ||
               (input.ActionText?.Length ?? 0) > limits.ColdStartActionMaxLength ||
               !input.StepHasStarted;
    }

    private static bool IsStall(InterventionRoutingInput input, InterventionThresholds limits)
    {
        if (!input.StepHasStarted)
        {
            return false;
        }

        var stalledByTime = input.MinutesSinceLastCompletion is int minutes &&
                            minutes >= limits.StallMinutes;
        var stalledByEdits = input.EditsSinceLastCompletionOnCurrentStep >= limits.StallEditCount;
        var stalledByPauses = input.PauseCountOnCurrentStep >= limits.StallPauseCount;
        return stalledByTime || stalledByEdits || stalledByPauses;
    }
}
