# C# → TS 测试映射（步骤 1–2）

| C# 项目 | C# 文件 | C# 用例 | TS 对应 / 未移植原因 |
| --- | --- | --- | --- |
| Domain | `ActiveRouteInvariantTests.cs` | `Selecting_a_route_makes_it_the_only_active_route` | `packages/core/tests/**/ActiveRouteInvariantTests.test.ts` :: `Selecting_a_route_makes_it_the_only_active_route` |
| Domain | `BehavioralTelemetryTests.cs` | `Recording_guide_step_shown_does_not_change_execution_state` | `packages/core/tests/**/BehavioralTelemetryTests.test.ts` :: `Recording_guide_step_shown_does_not_change_execution_state` |
| Domain | `BehavioralTelemetryTests.cs` | `Recording_unfinished_edit_does_not_change_execution_or_history_kinds` | `packages/core/tests/**/BehavioralTelemetryTests.test.ts` :: `Recording_unfinished_edit_does_not_change_execution_or_history_kinds` |
| Domain | `BehavioralTelemetryTests.cs` | `Pure_functions_compute_minutes_edits_and_recent_completions` | `packages/core/tests/**/BehavioralTelemetryTests.test.ts` :: `Pure_functions_compute_minutes_edits_and_recent_completions` |
| Domain | `ExecutionTransitionTests.cs` | `Capture_adds_only_an_inbox_entry_and_preserves_execution_state` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Capture_adds_only_an_inbox_entry_and_preserves_execution_state` |
| Domain | `ExecutionTransitionTests.cs` | `Capture_after_a_pause_preserves_the_existing_snapshot` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Capture_after_a_pause_preserves_the_existing_snapshot` |
| Domain | `ExecutionTransitionTests.cs` | `Pause_without_a_note_persists_a_complete_return_anchor` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Pause_without_a_note_persists_a_complete_return_anchor` |
| Domain | `ExecutionTransitionTests.cs` | `Completing_the_final_step_completes_the_route_and_clears_active_state` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Completing_the_final_step_completes_the_route_and_clears_active_state` |
| Domain | `ExecutionTransitionTests.cs` | `Completing_a_fallback_returns_to_the_original_unfinished_step` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Completing_a_fallback_returns_to_the_original_unfinished_step` |
| Domain | `ExecutionTransitionTests.cs` | `Restoring_an_archived_route_only_changes_its_lifecycle` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Restoring_an_archived_route_only_changes_its_lifecycle` |
| Domain | `ExecutionTransitionTests.cs` | `Restoring_an_archived_capture_only_clears_the_archive_flag` | `packages/core/tests/**/ExecutionTransitionTests.test.ts` :: `Restoring_an_archived_capture_only_clears_the_archive_flag` |
| Domain | `HistoryEventTests.cs` | `Starting_a_route_records_a_start_event_without_a_snapshot` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Starting_a_route_records_a_start_event_without_a_snapshot` |
| Domain | `HistoryEventTests.cs` | `Completing_a_step_records_the_step_as_a_fact` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Completing_a_step_records_the_step_as_a_fact` |
| Domain | `HistoryEventTests.cs` | `Completing_the_final_step_records_the_step_then_the_route_completion` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Completing_the_final_step_records_the_step_then_the_route_completion` |
| Domain | `HistoryEventTests.cs` | `Pausing_records_the_pause_without_rewriting_earlier_history` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Pausing_records_the_pause_without_rewriting_earlier_history` |
| Domain | `HistoryEventTests.cs` | `Switching_routes_records_the_pause_then_the_new_start` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Switching_routes_records_the_pause_then_the_new_start` |
| Domain | `HistoryEventTests.cs` | `Returning_to_a_previously_switched_route_is_recorded_as_a_resume` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Returning_to_a_previously_switched_route_is_recorded_as_a_resume` |
| Domain | `HistoryEventTests.cs` | `Capture_never_records_history_or_touches_execution_state` | `packages/core/tests/**/HistoryEventTests.test.ts` :: `Capture_never_records_history_or_touches_execution_state` |
| Domain | `InterventionActionTests.cs` | `Valid_micro_split_on_cold_start_is_kept` | `packages/core/tests/**/InterventionActionTests.test.ts` :: `Valid_micro_split_on_cold_start_is_kept` |
| Domain | `InterventionActionTests.cs` | `Valid_unblock_on_stall_is_kept` | `packages/core/tests/**/InterventionActionTests.test.ts` :: `Valid_unblock_on_stall_is_kept` |
| Domain | `InterventionActionTests.cs` | `Valid_reinforce_on_closure_is_kept` | `packages/core/tests/**/InterventionActionTests.test.ts` :: `Valid_reinforce_on_closure_is_kept` |
| Domain | `InterventionActionTests.cs` | `Wrong_window_or_shape_becomes_silent` | `packages/core/tests/**/InterventionActionTests.test.ts` :: `Wrong_window_or_shape_becomes_silent` |
| Domain | `InterventionActionTests.cs` | `Validator_does_not_require_app_state` | `packages/core/tests/**/InterventionActionTests.test.ts` :: `Validator_does_not_require_app_state` |
| Domain | `InterventionProviderTests.cs` | `Disabled_ai_never_calls_provider` | `packages/core/tests/**/InterventionProviderTests.test.ts` :: `Disabled_ai_never_calls_provider` |
| Domain | `InterventionProviderTests.cs` | `Silent_window_never_calls_provider` | `packages/core/tests/**/InterventionProviderTests.test.ts` :: `Silent_window_never_calls_provider` |
| Domain | `InterventionProviderTests.cs` | `Enabled_matching_window_calls_provider_once` | `packages/core/tests/**/InterventionProviderTests.test.ts` :: `Enabled_matching_window_calls_provider_once` |
| Domain | `InterventionProviderTests.cs` | `Provider_exception_becomes_silent` | `packages/core/tests/**/InterventionProviderTests.test.ts` :: `Provider_exception_becomes_silent` |
| Domain | `InterventionProviderTests.cs` | `No_op_provider_returns_silent` | `packages/core/tests/**/InterventionProviderTests.test.ts` :: `No_op_provider_returns_silent` |
| Domain | `InterventionRoutingTests.cs` | `Stable_progress_is_silent` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Stable_progress_is_silent` |
| Domain | `InterventionRoutingTests.cs` | `Cold_start_when_unstarted_and_empty_standard` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Cold_start_when_unstarted_and_empty_standard` |
| Domain | `InterventionRoutingTests.cs` | `Stall_when_pause_threshold_reached` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Stall_when_pause_threshold_reached` |
| Domain | `InterventionRoutingTests.cs` | `Closure_targets_just_completed_step_not_new_current` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Closure_targets_just_completed_step_not_new_current` |
| Domain | `InterventionRoutingTests.cs` | `Missing_data_without_signals_is_silent_when_started` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Missing_data_without_signals_is_silent_when_started` |
| Domain | `InterventionRoutingTests.cs` | `Alternate_thresholds_still_route` | `packages/core/tests/**/InterventionRoutingTests.test.ts` :: `Alternate_thresholds_still_route` |
| Domain | `PendingSuggestionTests.cs` | `Create_and_strike_leave_execution_unchanged` | `packages/core/tests/**/PendingSuggestionTests.test.ts` :: `Create_and_strike_leave_execution_unchanged` |
| Domain | `PendingSuggestionTests.cs` | `Adopt_inserts_unfinished_steps_without_changing_execution_state` | `packages/core/tests/**/PendingSuggestionTests.test.ts` :: `Adopt_inserts_unfinished_steps_without_changing_execution_state` |
| Domain | `PendingSuggestionTests.cs` | `Adopt_that_would_drop_current_step_is_rejected` | `packages/core/tests/**/PendingSuggestionTests.test.ts` :: `Adopt_that_would_drop_current_step_is_rejected` |
| Domain | `PlannedDateTests.cs` | `Setting_a_planned_date_never_changes_execution_state_steps_or_snapshots` | `packages/core/tests/**/PlannedDateTests.test.ts` :: `Setting_a_planned_date_never_changes_execution_state_steps_or_snapshots` |
| Domain | `PlannedDateTests.cs` | `A_planned_time_requires_a_planned_date` | `packages/core/tests/**/PlannedDateTests.test.ts` :: `A_planned_time_requires_a_planned_date` |
| Domain | `PlannedDateTests.cs` | `A_step_without_a_date_stays_unscheduled` | `packages/core/tests/**/PlannedDateTests.test.ts` :: `A_step_without_a_date_stays_unscheduled` |
| Domain | `PlannedDateTests.cs` | `A_step_can_be_created_with_a_planned_date_and_time` | `packages/core/tests/**/PlannedDateTests.test.ts` :: `A_step_can_be_created_with_a_planned_date_and_time` |
| Domain | `PlanningTransitionTests.cs` | `Planning_update_cannot_remove_the_step_referenced_by_the_newest_valid_snapshot` | `packages/core/tests/**/PlanningTransitionTests.test.ts` :: `Planning_update_cannot_remove_the_step_referenced_by_the_newest_valid_snapshot` |
| Domain | `PlanningTransitionTests.cs` | `Planning_update_preserves_ordered_steps_and_route_lifecycle` | `packages/core/tests/**/PlanningTransitionTests.test.ts` :: `Planning_update_preserves_ordered_steps_and_route_lifecycle` |
| Domain | `PlanningTransitionTests.cs` | `Planning_can_archive_a_non_active_route_and_a_capture_without_deleting_them` | `packages/core/tests/**/PlanningTransitionTests.test.ts` :: `Planning_can_archive_a_non_active_route_and_a_capture_without_deleting_them` |
| Domain | `PlanningTransitionTests.cs` | `Converting_a_capture_creates_a_draft_and_archives_only_the_source_capture` | `packages/core/tests/**/PlanningTransitionTests.test.ts` :: `Converting_a_capture_creates_a_draft_and_archives_only_the_source_capture` |
| Domain | `PlanningTransitionTests.cs` | `Starting_a_fallback_requires_a_normal_execution_mode` | `packages/core/tests/**/PlanningTransitionTests.test.ts` :: `Starting_a_fallback_requires_a_normal_execution_mode` |
| Domain | `ProjectOrganizationTests.cs` | `Assigning_a_project_creates_it_once_and_reuses_it_by_name` | `packages/core/tests/**/ProjectOrganizationTests.test.ts` :: `Assigning_a_project_creates_it_once_and_reuses_it_by_name` |
| Domain | `ProjectOrganizationTests.cs` | `Assigning_an_empty_project_name_unassigns_without_deleting_the_project` | `packages/core/tests/**/ProjectOrganizationTests.test.ts` :: `Assigning_an_empty_project_name_unassigns_without_deleting_the_project` |
| Domain | `ProjectOrganizationTests.cs` | `Assigning_a_project_never_changes_execution_state_steps_or_snapshots` | `packages/core/tests/**/ProjectOrganizationTests.test.ts` :: `Assigning_a_project_never_changes_execution_state_steps_or_snapshots` |
| Domain | `ProjectOrganizationTests.cs` | `A_route_cannot_reference_a_project_that_does_not_exist` | `packages/core/tests/**/ProjectOrganizationTests.test.ts` :: `A_route_cannot_reference_a_project_that_does_not_exist` |
| Domain | `ProjectOrganizationTests.cs` | `A_new_route_can_be_created_directly_inside_a_project` | `packages/core/tests/**/ProjectOrganizationTests.test.ts` :: `A_new_route_can_be_created_directly_inside_a_project` |
| Domain | `RecoveryInvariantTests.cs` | `Restoring_an_active_route_without_an_active_route_id_is_rejected` | `packages/core/tests/**/RecoveryInvariantTests.test.ts` :: `Restoring_an_active_route_without_an_active_route_id_is_rejected` |
| Domain | `RecoveryInvariantTests.cs` | `An_invalid_historical_snapshot_is_retained_but_not_used_for_recovery` | `packages/core/tests/**/RecoveryInvariantTests.test.ts` :: `An_invalid_historical_snapshot_is_retained_but_not_used_for_recovery` |
| Domain | `RecoveryInvariantTests.cs` | `Restoring_a_completed_current_step_recalculates_to_the_next_unfinished_step` | `packages/core/tests/**/RecoveryInvariantTests.test.ts` :: `Restoring_a_completed_current_step_recalculates_to_the_next_unfinished_step` |
| Domain | `RouteSwitchingTests.cs` | `Planning_can_add_a_draft_route_without_activating_it` | `packages/core/tests/**/RouteSwitchingTests.test.ts` :: `Planning_can_add_a_draft_route_without_activating_it` |
| Domain | `RouteSwitchingTests.cs` | `Default_route_selection_cannot_switch_away_from_an_active_route_without_an_anchor_time` | `packages/core/tests/**/RouteSwitchingTests.test.ts` :: `Default_route_selection_cannot_switch_away_from_an_active_route_without_an_anchor_time` |
| Domain | `RouteSwitchingTests.cs` | `Capturing_without_an_active_route_does_not_create_or_activate_a_route` | `packages/core/tests/**/RouteSwitchingTests.test.ts` :: `Capturing_without_an_active_route_does_not_create_or_activate_a_route` |
| Domain | `RouteSwitchingTests.cs` | `Switching_routes_persists_the_old_route_anchor_before_new_route_activation` | `packages/core/tests/**/RouteSwitchingTests.test.ts` :: `Switching_routes_persists_the_old_route_anchor_before_new_route_activation` |
| Domain | `RouteSwitchingTests.cs` | `A_route_without_an_unfinished_step_cannot_become_active` | `packages/core/tests/**/RouteSwitchingTests.test.ts` :: `A_route_without_an_unfinished_step_cannot_become_active` |
| Domain | `StuckStateTests.cs` | `A_step_without_a_fallback_accepts_one_block_sentence_and_saves_the_anchor` | `packages/core/tests/**/StuckStateTests.test.ts` :: `A_step_without_a_fallback_accepts_one_block_sentence_and_saves_the_anchor` |
| Domain | `StuckStateTests.cs` | `Returning_from_a_blocked_state_restores_the_same_normal_action` | `packages/core/tests/**/StuckStateTests.test.ts` :: `Returning_from_a_blocked_state_restores_the_same_normal_action` |
| Domain | `StuckStateTests.cs` | `A_block_description_cannot_contain_multiple_sentences_or_lines` | `packages/core/tests/**/StuckStateTests.test.ts` :: `A_block_description_cannot_contain_multiple_sentences_or_lines` |
| Domain | `TaskFlowTests.cs` | `Starting_a_task_flow_creates_one_instance_and_activates_it` | `packages/core/tests/**/TaskFlowTests.test.ts` :: `Starting_a_task_flow_creates_one_instance_and_activates_it` |
| Domain | `TaskFlowTests.cs` | `Starting_a_flow_with_an_unfinished_instance_resumes_it_without_a_self_snapshot` | `packages/core/tests/**/TaskFlowTests.test.ts` :: `Starting_a_flow_with_an_unfinished_instance_resumes_it_without_a_self_snapshot` |
| Domain | `TaskFlowTests.cs` | `Adding_an_edited_flow_never_rewrites_an_existing_instance` | `packages/core/tests/**/TaskFlowTests.test.ts` :: `Adding_an_edited_flow_never_rewrites_an_existing_instance` |
| Domain | `TaskFlowTests.cs` | `Creating_a_flow_from_a_route_copies_its_steps_without_activating_anything` | `packages/core/tests/**/TaskFlowTests.test.ts` :: `Creating_a_flow_from_a_route_copies_its_steps_without_activating_anything` |
| Domain | `TaskFlowTests.cs` | `A_task_flow_requires_a_title_and_at_least_one_step` | `packages/core/tests/**/TaskFlowTests.test.ts` :: `A_task_flow_requires_a_title_and_at_least_one_step` |
| Persistence | `BehavioralEventPersistenceTests.cs` | `Behavioral_events_and_suggestions_survive_store_recreation` | `packages/core/tests/**/BehavioralEventPersistenceTests.test.ts` :: `Behavioral_events_and_suggestions_survive_store_recreation` |
| Persistence | `BehavioralEventPersistenceTests.cs` | `Failed_save_does_not_persist_behavioral_event` | `packages/core/tests/**/BehavioralEventPersistenceTests.test.ts` :: `Failed_save_does_not_persist_behavioral_event` |
| Persistence | `BehavioralEventPersistenceTests.cs` | `Legacy_payload_without_behavioral_fields_loads` | `packages/core/tests/**/BehavioralEventPersistenceTests.test.ts` :: `Legacy_payload_without_behavioral_fields_loads`（步骤 2 额外剥离缺失字段以强化缺省行为） |
| Persistence | `HistoryPersistenceTests.cs` | `History_survives_store_recreation` | `packages/core/tests/**/HistoryPersistenceTests.test.ts` :: `History_survives_store_recreation` |
| Persistence | `HistoryPersistenceTests.cs` | `A_payload_written_before_history_existed_still_loads_without_events` | `packages/core/tests/**/HistoryPersistenceTests.test.ts` :: `A_payload_written_before_history_existed_still_loads_without_events` |
| Persistence | `ProjectPersistenceTests.cs` | `Projects_and_route_ownership_survive_store_recreation` | `packages/core/tests/**/ProjectPersistenceTests.test.ts` :: `Projects_and_route_ownership_survive_store_recreation` |
| Persistence | `ProjectPersistenceTests.cs` | `A_payload_written_before_projects_existed_still_loads_as_unassigned` | `packages/core/tests/**/ProjectPersistenceTests.test.ts` :: `A_payload_written_before_projects_existed_still_loads_as_unassigned` |
| Persistence | `SqliteStateStoreTests.cs` | `Restart_after_final_step_completion_keeps_other_routes_inactive` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Restart_after_final_step_completion_keeps_other_routes_inactive` |
| Persistence | `SqliteStateStoreTests.cs` | `Restart_after_route_switch_recovers_only_the_new_active_route` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Restart_after_route_switch_recovers_only_the_new_active_route` |
| Persistence | `SqliteStateStoreTests.cs` | `Restart_recovery_uses_the_latest_valid_snapshot_of_the_active_route` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Restart_recovery_uses_the_latest_valid_snapshot_of_the_active_route` |
| Persistence | `SqliteStateStoreTests.cs` | `Saved_capture_and_pause_anchor_survive_store_recreation` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Saved_capture_and_pause_anchor_survive_store_recreation` |
| Persistence | `SqliteStateStoreTests.cs` | `Failed_write_does_not_replace_the_previous_durable_state` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Failed_write_does_not_replace_the_previous_durable_state` |
| Persistence | `SqliteStateStoreTests.cs` | `Restored_archived_route_and_capture_survive_store_recreation_without_changing_execution_state` | `packages/core/tests/**/SqliteStateStoreTests.test.ts` :: `Restored_archived_route_and_capture_survive_store_recreation_without_changing_execution_state` |
| App | `ControlGeometryContractTests.cs` | `Every_shared_control_style_uses_32_px_height_and_8_px_control_radius` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `ControlGeometryContractTests.cs` | `Selection_is_neutral_and_green_appears_only_for_primary_focus_and_input_focus` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `ControlGeometryContractTests.cs` | `Header_mode_switch_is_a_grey_track_with_a_white_hairlined_thumb` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `ControlGeometryContractTests.cs` | `Main_window_uses_only_normalised_radii_and_32_px_inputs` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `ControlGeometryContractTests.cs` | `Guide_action_card_carries_no_decorative_shadow_or_translation` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `ExecutionSessionTests.cs` | `Startup_diagnostics_are_available_to_the_generated_entry_point_and_unhandled_exception_path` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Startup_trace_records_opt_in_fixture_stages` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Startup_window_probe_requires_the_Daily_window_title` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Startup_window_probe_can_keep_the_verified_fixture_process_running` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Ui_fixture_supports_relaunch_without_reseeding` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Fail_save_store_loads_real_state_but_rejects_every_write` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Fail_save_store_loads_real_state_but_rejects_every_write` |
| App | `ExecutionSessionTests.cs` | `Ui_fixture_has_dedicated_reuse_and_fail_save_launchers` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Main_window_only_enables_fail_save_store_for_the_explicit_fixture_switch` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Main_window_explicitly_sets_the_native_window_title` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Database_locator_accepts_an_explicit_isolated_path` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Window_presentation_uses_a_compact_desktop_default_and_transient_status_lifetimes` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Window_presentation_uses_a_compact_desktop_default_and_transient_status_lifetimes` |
| App | `ExecutionSessionTests.cs` | `Planning_surface_uses_crisp_stitch_inputs_and_reflows_when_narrow` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Compact_planning_uses_list_to_detail_state_and_restores_the_list_context` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Compact_planning_uses_list_to_detail_state_and_restores_the_list_context` |
| App | `ExecutionSessionTests.cs` | `Narrow_planning_shell_exposes_explicit_back_surfaces_and_responsive_width_constraints` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Compact_detail_layout_constrains_the_planning_grid_to_the_visible_content_viewport` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Compact_detail_surfaces_stay_in_the_star_sized_detail_column` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Planning_lists_give_inner_scroll_viewers_a_constrained_grid_row` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Segmented_control_uses_one_corner_radius_and_a_sliding_indicator` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Guide_action_card_uses_the_shared_content_card_padding` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Scrollable_pages_anchor_overflow_at_the_scroll_origin_and_the_inbox_detail_keeps_its_own_scroller` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Capture_context_lock_preserves_the_origin_while_the_surface_is_open` | `packages/core/tests/**/CaptureContextLockTests.test.ts` :: `Capture_context_lock_preserves_the_origin_while_the_surface_is_open` |
| App | `ExecutionSessionTests.cs` | `Capture_context_lock_releases_the_origin_only_for_success_or_explicit_cancel` | `packages/core/tests/**/CaptureContextLockTests.test.ts` :: `Capture_context_lock_releases_the_origin_only_for_success_or_explicit_cancel` |
| App | `ExecutionSessionTests.cs` | `Capture_surface_is_modal_across_the_entire_window` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Planning_route_editor_distinguishes_primary_secondary_and_destructive_step_actions` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Route_list_groups_visible_routes_by_lifecycle_and_excludes_archived_routes` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Route_list_groups_visible_routes_by_lifecycle_and_excludes_archived_routes` |
| App | `ExecutionSessionTests.cs` | `Route_list_orders_paused_routes_by_newest_valid_return_anchor` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Route_list_orders_paused_routes_by_newest_valid_return_anchor` |
| App | `ExecutionSessionTests.cs` | `Route_list_item_uses_the_paused_anchor_and_reports_progress_and_read_only_context` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Route_list_item_uses_the_paused_anchor_and_reports_progress_and_read_only_context` |
| App | `ExecutionSessionTests.cs` | `Routes_ui_exposes_status_and_project_grouping_with_project_ownership` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Archive_workspace_exposes_separate_restore_surfaces` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Normal_planning_lists_exclude_archived_content` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Normal_planning_lists_exclude_archived_content` |
| App | `ExecutionSessionTests.cs` | `Guide_presentation_exposes_only_the_commands_allowed_by_the_execution_mode` | `packages/core/tests/**/GuidePresentationTests.test.ts` :: `Guide_presentation_exposes_only_the_commands_allowed_by_the_execution_mode` |
| App | `ExecutionSessionTests.cs` | `Guide_presentation_includes_route_and_step_context_for_an_active_route` | `packages/core/tests/**/GuidePresentationTests.test.ts` :: `Guide_presentation_includes_route_and_step_context_for_an_active_route` |
| App | `ExecutionSessionTests.cs` | `Failed_capture_keeps_the_visible_and_durable_state_unchanged` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Failed_capture_keeps_the_visible_and_durable_state_unchanged` |
| App | `ExecutionSessionTests.cs` | `Failed_final_completion_does_not_show_the_no_active_route_state` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Failed_final_completion_does_not_show_the_no_active_route_state` |
| App | `ExecutionSessionTests.cs` | `Failed_route_switch_keeps_the_original_active_route_after_restart` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Failed_route_switch_keeps_the_original_active_route_after_restart` |
| App | `ExecutionSessionTests.cs` | `Failed_archive_restore_keeps_visible_and_durable_state_unchanged` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Failed_archive_restore_keeps_visible_and_durable_state_unchanged` |
| App | `ExecutionSessionTests.cs` | `Fallback_and_blocked_guide_states_survive_session_recreation` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Fallback_and_blocked_guide_states_survive_session_recreation` |
| App | `ExecutionSessionTests.cs` | `Ui006_organizing_capture_persists_without_changing_raw_text` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Ui006_organizing_capture_persists_without_changing_raw_text` |
| App | `ExecutionSessionTests.cs` | `Ui006_inbox_filter_searches_both_texts_and_excludes_archived_entries` | `packages/core/tests/**/InboxPresentationTests.test.ts` :: `Ui006_inbox_filter_searches_both_texts_and_excludes_archived_entries` |
| App | `ExecutionSessionTests.cs` | `Main_window_does_not_assign_resource_dictionaries_to_framework_elements` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Ui006_route_search_matches_title_and_retained_next_action` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Ui006_route_search_matches_title_and_retained_next_action` |
| App | `ExecutionSessionTests.cs` | `Ui006_language_preference_defaults_and_persists_without_touching_user_content` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Ui006_language_preference_defaults_and_persists_without_touching_user_content` |
| App | `ExecutionSessionTests.cs` | `Ui006_failed_organized_capture_write_keeps_state_unchanged` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Ui006_failed_organized_capture_write_keeps_state_unchanged` |
| App | `ExecutionSessionTests.cs` | `Project_assignment_persists_through_the_session_without_touching_execution_state` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Project_assignment_persists_through_the_session_without_touching_execution_state` |
| App | `ExecutionSessionTests.cs` | `Session_records_history_for_start_completion_and_capture_free_of_events` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Session_records_history_for_start_completion_and_capture_free_of_events` |
| App | `ExecutionSessionTests.cs` | `Application_declares_per_monitor_v2_dpi_awareness_through_its_manifest` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `ExecutionSessionTests.cs` | `Failed_behavioral_record_keeps_memory_and_store_unchanged` | `packages/core/tests/**/ExecutionSessionTests.test.ts` :: `Failed_behavioral_record_keeps_memory_and_store_unchanged` |
| App | `NewRouteEditorEntryTests.cs` | `Routes_page_wires_the_immersive_create_editor_entry` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `NewRouteEditorEntryTests.cs` | `Archive_leaves_the_list_row_and_make_current_downgrades_to_secondary` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `PlanningNavigationTests.cs` | `Planning_destinations_cover_four_sections_plus_secondary_archive` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Planning_destinations_cover_four_sections_plus_secondary_archive` |
| App | `PlanningNavigationTests.cs` | `Planning_shell_exposes_a_navigation_entry_and_a_workspace_for_every_section` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `PlanningNavigationTests.cs` | `Switching_destination_preserves_the_other_section_list_context` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Switching_destination_preserves_the_other_section_list_context` |
| App | `PlanningNavigationTests.cs` | `Sections_without_a_detail_view_yet_reject_open_detail` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Sections_without_a_detail_view_yet_reject_open_detail` |
| App | `ProjectGroupingTests.cs` | `Project_grouping_orders_projects_by_name_and_keeps_unassigned_last` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Project_grouping_orders_projects_by_name_and_keeps_unassigned_last` |
| App | `ProjectGroupingTests.cs` | `Project_grouping_orders_routes_inside_a_group_by_lifecycle` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Project_grouping_orders_routes_inside_a_group_by_lifecycle` |
| App | `ProjectGroupingTests.cs` | `Route_search_matches_the_project_name` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Route_search_matches_the_project_name` |
| App | `ProjectGroupingTests.cs` | `Project_grouping_omits_projects_without_visible_routes_without_deleting_them` | `packages/core/tests/**/RouteListPresentationTests.test.ts` :: `Project_grouping_omits_projects_without_visible_routes_without_deleting_them` |
| App | `ReviewTimelineTests.cs` | `Timeline_lists_recorded_facts_newest_first` | `packages/core/tests/**/ReviewTimelineTests.test.ts` :: `Timeline_lists_recorded_facts_newest_first` |
| App | `ReviewTimelineTests.cs` | `Timeline_is_empty_without_recorded_history` | `packages/core/tests/**/ReviewTimelineTests.test.ts` :: `Timeline_is_empty_without_recorded_history` |
| App | `ReviewTimelineTests.cs` | `Timeline_never_derives_facts_from_snapshots_or_step_state` | `packages/core/tests/**/ReviewTimelineTests.test.ts` :: `Timeline_never_derives_facts_from_snapshots_or_step_state` |
| App | `ReviewTimelineTests.cs` | `History_kind_labels_follow_the_language_preference` | `packages/core/tests/**/UiTextTests.test.ts` :: `History_kind_labels_follow_the_language_preference` |
| App | `ReviewTimelineTests.cs` | `Review_surface_exposes_a_read_only_timeline_panel` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `RouteDetailReadOnlyTests.cs` | `Route_detail_opens_read_only` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Route_detail_opens_read_only` |
| App | `RouteDetailReadOnlyTests.cs` | `Explicit_edit_switches_to_editing_and_ending_edit_returns_to_read_only` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Explicit_edit_switches_to_editing_and_ending_edit_returns_to_read_only` |
| App | `RouteDetailReadOnlyTests.cs` | `Editing_cannot_be_entered_without_an_open_route_detail` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Editing_cannot_be_entered_without_an_open_route_detail` |
| App | `RouteDetailReadOnlyTests.cs` | `Creating_a_route_opens_the_separate_route_editor_with_no_selected_route` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Creating_a_route_opens_the_separate_route_editor_with_no_selected_route` |
| App | `RouteDetailReadOnlyTests.cs` | `Ending_the_create_editor_returns_to_the_detail_of_the_saved_route` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Ending_the_create_editor_returns_to_the_detail_of_the_saved_route` |
| App | `RouteDetailReadOnlyTests.cs` | `Cancelling_the_create_editor_returns_to_the_list_with_nothing_selected` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Cancelling_the_create_editor_returns_to_the_list_with_nothing_selected` |
| App | `RouteDetailReadOnlyTests.cs` | `Returning_to_the_list_clears_the_edit_mode_and_keeps_the_list_context` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Returning_to_the_list_clears_the_edit_mode_and_keeps_the_list_context` |
| App | `RouteDetailReadOnlyTests.cs` | `Inbox_detail_carries_no_route_edit_mode` | `packages/core/tests/**/ResponsivePlanningTests.test.ts` :: `Inbox_detail_carries_no_route_edit_mode` |
| App | `RouteDetailReadOnlyUiContractTests.cs` | `Routes_detail_surface_is_read_only_by_default_and_editing_is_an_explicit_swap` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `SegmentedControlContractTests.cs` | `Every_segmented_group_rides_one_grey_track_containing_each_option` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `SegmentedControlContractTests.cs` | `Segmented_options_share_one_track_option_and_one_white_hairlined_thumb` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `SegmentedControlContractTests.cs` | `Mode_switch_track_is_32_tall_and_its_sliding_thumb_is_28` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `TaskBoardPresentationTests.cs` | `Tasks_exclude_completed_steps_and_archived_routes` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Tasks_exclude_completed_steps_and_archived_routes` |
| App | `TaskBoardPresentationTests.cs` | `Tasks_report_steps_without_a_completion_standard_as_not_ready` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Tasks_report_steps_without_a_completion_standard_as_not_ready` |
| App | `TaskBoardPresentationTests.cs` | `Tasks_follow_route_title_then_step_order` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Tasks_follow_route_title_then_step_order` |
| App | `TaskBoardPresentationTests.cs` | `Calendar_buckets_sort_dated_tasks_ascending_and_keep_unscheduled_last` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Calendar_buckets_sort_dated_tasks_ascending_and_keep_unscheduled_last` |
| App | `TaskBoardPresentationTests.cs` | `Calendar_buckets_place_the_all_day_row_before_timed_tasks` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Calendar_buckets_place_the_all_day_row_before_timed_tasks` |
| App | `TaskBoardPresentationTests.cs` | `Filter_matches_action_or_route_title_and_keeps_existing_order` | `packages/core/tests/**/TaskBoardPresentationTests.test.ts` :: `Filter_matches_action_or_route_title_and_keeps_existing_order` |
| App | `TaskBoardPresentationTests.cs` | `Task_board_surface_exposes_calendar_list_search_and_step_dates` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `TaskFlowPresentationTests.cs` | `Flows_are_listed_alphabetically_and_report_an_unfinished_instance` | `packages/core/tests/**/TaskFlowPresentationTests.test.ts` :: `Flows_are_listed_alphabetically_and_report_an_unfinished_instance` |
| App | `TaskFlowPresentationTests.cs` | `Task_flow_surface_exposes_the_group_actions_inside_the_routes_section` | **未移植**：读 XAML / 代码契约、fixture 启动器或 Windows 清单，非 TS 核心 |
| App | `TaskFlowPresentationTests.cs` | `Task_flows_and_their_instances_survive_store_recreation` | `packages/core/tests/**/TaskFlowPresentationTests.test.ts` :: `Task_flows_and_their_instances_survive_store_recreation` |
| App | `Ui012NarrationTooltipContractTests.cs` | `Removed_narration_text_blocks_no_longer_exist_in_xaml_or_get_visible_text_assigned` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui012NarrationTooltipContractTests.cs` | `Every_touched_narration_has_a_non_empty_english_tooltip_via_t` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui012NarrationTooltipContractTests.cs` | `Keep_strings_validation_destructive_status_and_empty_states_still_exist` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui014StatusLocalizationContractTests.cs` | `Localized_status_messages_have_exact_non_empty_english_via_t` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui014StatusLocalizationContractTests.cs` | `Capture_drawer_and_other_unhandled_literals_are_localized_in_apply_language` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui014StatusLocalizationContractTests.cs` | `No_remaining_show_status_with_hard_coded_chinese_literal` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui014StatusLocalizationContractTests.cs` | `Ui010_leftover_accent_green_is_gone_from_xaml` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui014StatusLocalizationContractTests.cs` | `Keep_strings_still_exist_after_localization` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui015DedupContractTests.cs` | `One_shared_routes_taskflows_switcher_remains_and_the_taskflows_page_copy_is_gone` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui015DedupContractTests.cs` | `Save_as_task_flow_left_the_route_rows_and_lives_in_the_detail_panel` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `Ui015DedupContractTests.cs` | `NoActivePanel_has_no_capture_entry_and_the_footer_entry_is_the_only_one` | **未移植**：读 XAML / MainWindow.xaml.cs 的 UI 契约测试，非 TS 核心行为 |
| App | `WindowPresentationTests.cs` | `Initial_size_at_96_dpi_matches_the_logical_default_exactly` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_at_96_dpi_matches_the_logical_default_exactly` |
| App | `WindowPresentationTests.cs` | `Initial_size_at_120_dpi_scales_to_125_percent` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_at_120_dpi_scales_to_125_percent` |
| App | `WindowPresentationTests.cs` | `Initial_size_at_144_dpi_scales_to_150_percent` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_at_144_dpi_scales_to_150_percent` |
| App | `WindowPresentationTests.cs` | `Initial_size_is_clamped_to_the_work_area_with_a_safety_margin` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_is_clamped_to_the_work_area_with_a_safety_margin` |
| App | `WindowPresentationTests.cs` | `Initial_size_never_falls_below_the_minimum_window_size` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_never_falls_below_the_minimum_window_size` |
| App | `WindowPresentationTests.cs` | `Initial_size_rounds_half_scaled_pixels_away_from_zero` | `packages/core/tests/**/WindowPresentationTests.test.ts` :: `Initial_size_rounds_half_scaled_pixels_away_from_zero` |

## 汇总
- 已移植：137（步骤 1 的 124 + 步骤 2 Persistence 13）
- 步骤 2 额外验收（非 C# 一一对应）：`SqliteSessionIntegrationTests.test.ts`（重启文件恢复 / 失败不改内存 / UI 替身不可直写库）
- 明确未移植：49（其余 App / XAML 契约等）
- 疑似遗漏：0
- **数据迁移**：全新 TS schema；**不迁移**旧 C# / Microsoft.Data.Sqlite 测试库

