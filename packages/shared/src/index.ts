export type {
    VolumeSet,
    RpeSet,
    ExerciseScopedSet,
    TrainingSet,
    SummarizableSession,
    PlannedExercise,
    PlannedWorkout,
} from "./types";

export type { MuscleVolume } from "./planned-volume";

export type {
    GroupableExercise,
    ExerciseGroupRun,
    ExerciseGroupTypeValue,
    GroupMembership,
    RotationItem,
} from "./exercise-groups";

export type {
    NotificationKindValue,
    NotificationDecision,
    NotificationDecisionInput,
    NotificationMessage,
    PeriodSummary,
    SummarySession,
} from "./notifications";

export type { BodyWeightEntry } from "./body-weight";
export type { LoadType, RepUnit, LoadContext } from "./effective-load";

export type { RecordCandidateSet, ExerciseRecordStats } from "./records";

export { effectiveLoad, effectiveVolume } from "./effective-load";
export { summarizeSessionRecords } from "./records";

export { externalLoad, calculateSetVolume, setVolume, calculateTotalVolume } from "./volume";
export {
    EXERCISE_GROUP_TYPES,
    DEFAULT_GROUP_TYPE,
    findExerciseGroups,
    normalizeExerciseGroups,
    buildGroupMembership,
    findActiveExerciseIndex,
} from "./exercise-groups";
export {
    summarizePlannedVolume,
    findSinglePointMuscles,
    weeklyExposures,
    estimateSessionsPerWeek,
} from "./planned-volume";
export {
    SUGGESTED_PROGRAMS_PATH,
    isShareToken,
    isSafeReturnPath,
    shareTokenFromReturnPath,
} from "./share-links";
export {
    AUTO_CLOSE_AFTER_MS,
    EMPTY_DISCARD_AFTER_MS,
    decideOpenSession,
    normalizeLastSetAt,
    resolveCompletedAt,
    shouldSendDraft,
} from "./session-closing";
export type { OpenSessionAction } from "./session-closing";
export { restoreDraftSets } from "./session-draft";
export type { DraftSet } from "./session-draft";
export { buildAdminMetrics, filterAdminUsers } from "./admin-metrics";
export type {
    AdminFeature,
    AdminMetrics,
    AdminMetricsInput,
    AdminUserFilters,
    AdminUserRow,
    AdminUserStatus,
} from "./admin-metrics";
export {
    isValidTimezone,
    toLocalDateStr,
    toLocalHour,
    addDaysToDateStr,
    daysBetweenDateStrs,
    mondayOfDateStr,
    isoWeekKey,
} from "./dates";
export {
    MIN_REMINDER_HOUR,
    MAX_REMINDER_HOUR,
    DEFAULT_REMINDER_HOUR,
    habitualHour,
    decideNotification,
    isSunday,
    weeklyPeriod,
    monthlyPeriod,
    summarizePeriod,
    reminderMessage,
    summaryMessage,
} from "./notifications";
export { resolveBodyWeightAt } from "./body-weight";
export { calculateE1RM } from "./e1rm";
export { rewardForSet } from "./set-reward";
export type { SetReward, RewardSet } from "./set-reward";
export {
    calculateAverageRPE,
    calculateSessionDuration,
    calculateSessionSummary,
} from "./session";
export { BETA_FEATURES } from "./beta";
export type { BetaFeature } from "./beta";
export {
    JAM_MAX_MEMBERS,
    isPlateLoaded,
    jamExerciseMode,
    jamLastWeight,
    jamMemberProgress,
    buildJamSummary,
    jamPlateSwap,
    jamTurnForExercise,
    pickJamEntryExercise,
    resolveJamTurn,
} from "./jam";
export type {
    JamExerciseModeValue,
    JamMemberProgress,
    JamMemberState,
    JamPresence,
    JamState,
    JamSummary,
    JamSummaryRow,
    JamSummaryStatus,
    JamTurnCandidate,
} from "./jam";
export {
    REP_RANGE_SPREAD,
    formatWeightPtBr,
    roundToIncrement,
    summarizeExecution,
    bandIncrement,
    inferIncrement,
    countStall,
    getProgressionAdvice,
    advanceAdvice,
    buildAdviceChain,
} from "./progression";
export type {
    ProgressionVerdict,
    ProgressionAdvice,
    ExecutionSummary,
    LoggedSet,
    ProgressionExecution,
} from "./progression";
export { summarizeExecutedVolume, EXECUTED_VOLUME_BASELINE_WEEKS } from "./executed-volume";
export type {
    ExecutedSet,
    ExecutedSession,
    ExecutedMuscleVolume,
    ExecutedVolumeSummary,
} from "./executed-volume";
export {
    analyzeExerciseTrend,
    MIN_TREND_EXECUTIONS,
    STALL_THRESHOLD_SESSIONS,
    REGRESSION_THRESHOLD_PCT,
} from "./exercise-trends";
export type { TrendExecution, TrendStatus, ExerciseTrend } from "./exercise-trends";
export * from "./observations";
export * from "./adherence";
