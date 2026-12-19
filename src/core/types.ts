// Strict canonical domain types for ChronicleLedger

export type SourceId = string & { readonly __brand: 'SourceId' };
export type RecordId = string & { readonly __brand: 'RecordId' };
export type InsightId = string & { readonly __brand: 'InsightId' };
export type ChallengeId = string & { readonly __brand: 'ChallengeId' };

export const asSourceId = (id: string): SourceId => id as SourceId;
export const asRecordId = (id: string): RecordId => id as RecordId;
export const asInsightId = (id: string): InsightId => id as InsightId;
export const asChallengeId = (id: string): ChallengeId => id as ChallengeId;

export type SourceKind =
  | 'journal'
  | 'calendar'
  | 'expense_csv'
  | 'activity_csv'
  | 'project_log'
  | 'retrospective';

export type PrivacyLevel = 'public' | 'private';

export type PrivacyReason =
  | 'user_marked'
  | 'file_default'
  | 'ics_class_private'
  | 'inline_tag'
  | 'frontmatter'
  | 'sensitive_heuristic';

export type MonthKey = `${number}-${
  | '01'
  | '02'
  | '03'
  | '04'
  | '05'
  | '06'
  | '07'
  | '08'
  | '09'
  | '10'
  | '11'
  | '12'}`;

export interface RecordLocation {
  readonly type: 'row' | 'line_range' | 'event' | 'entry';
  readonly ref: string;
}

export interface RecordNumeric {
  readonly energyScore?: number;
  readonly durationMinutes?: number;
  readonly amount?: number;
  readonly currency?: string;
  readonly sentiment?: number;
}

export interface SourceDocument {
  readonly id: SourceId;
  readonly fileName: string;
  readonly kind: SourceKind;
  readonly byteSize: number;
  readonly ingestedAt: string;
  readonly defaultPrivacy: PrivacyLevel;
  readonly contentHash: string;
  readonly warnings: readonly string[];
}

export interface NormalizedRecord {
  readonly id: RecordId;
  readonly sourceId: SourceId;
  readonly sourceKind: SourceKind;
  readonly fileName: string;
  readonly date: string; // YYYY-MM-DD
  readonly month: MonthKey;
  readonly location: RecordLocation;
  readonly title: string;
  readonly text: string;
  readonly numeric: RecordNumeric;
  readonly tags: readonly string[];
  readonly privacy: PrivacyLevel;
  readonly privacyReasons: readonly PrivacyReason[];
  readonly heuristicWarnings: readonly string[];
}

export interface Citation {
  readonly recordId: RecordId;
  readonly sourceId: SourceId;
  readonly fileName: string;
  readonly date: string;
  readonly locationRef: string;
  readonly excerpt: string;
}

export type EvidenceStrength = 'strong' | 'moderate' | 'thin';
export type InsightCategory = 'pattern' | 'turning_point' | 'blind_spot';
export type InsightLifecycle = 'active' | 'reshaped' | 'disputed' | 'suppressed_thin';

export interface Insight {
  readonly id: InsightId;
  readonly category: InsightCategory;
  readonly title: string;
  readonly claim: string;
  readonly rationale: string;
  readonly evidenceStrength: EvidenceStrength;
  readonly thinReasons: readonly string[];
  readonly confidence: number; // 0..1
  readonly lifecycle: InsightLifecycle;
  readonly citations: readonly Citation[];
  readonly relatedMonths: readonly MonthKey[];
  readonly challengeIds: readonly ChallengeId[];
  readonly originalClaim?: string;
  readonly reshapedSummary?: string;
}

export interface CoverageAudit {
  readonly totalRecords: number;
  readonly distinctMonths: readonly MonthKey[];
  readonly sourceKinds: readonly SourceKind[];
  readonly evidenceStrength: EvidenceStrength;
  readonly isThin: boolean;
  readonly thinReasons: readonly string[];
  readonly admissionMessage: string;
  readonly recommendedUploads: readonly string[];
}

export interface MonthlyMetric {
  readonly month: MonthKey;
  readonly recordCount: number;
  readonly sourceKinds: readonly SourceKind[];
  readonly drainScore: number; // 0..100
  readonly drainDrivers: readonly string[];
  readonly meetingHours: number;
  readonly recoveryHours: number;
  readonly totalSpend: number;
  readonly avgEnergy: number | null;
  readonly avgSentiment: number | null;
  readonly evidenceStrength: EvidenceStrength;
  readonly citations: readonly Citation[];
  readonly challengeAdjusted: boolean;
}

export type ChallengeAction =
  | { readonly type: 'dispute'; readonly reason: string }
  | { readonly type: 'reframe'; readonly newInterpretation: string; readonly drainDelta?: number }
  | { readonly type: 'exclude_source'; readonly sourceId: SourceId; readonly reason: string }
  | { readonly type: 'reweight_record'; readonly recordId: RecordId; readonly weight: 0 | 0.5 | 1 | 2 }
  | { readonly type: 'mark_private'; readonly recordId: RecordId };

export interface ChallengeAdjustment {
  readonly id: ChallengeId;
  readonly targetInsightId?: InsightId;
  readonly targetMonth?: MonthKey;
  readonly createdAt: string;
  readonly action: ChallengeAction;
  readonly userNote: string;
}

export interface QaTurn {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
  readonly evidenceStrength: EvidenceStrength;
  readonly thinAdmission?: string;
  readonly citations: readonly Citation[];
  readonly referencedInsightIds: readonly InsightId[];
  readonly derivedFromChallengeCount: number;
  readonly engine: 'local_deterministic' | 'gemini_verified';
}

export type PlanBucket = 'stop' | 'keep' | 'experiment' | 'guardrail';

export interface PlanAction {
  readonly id: string;
  readonly bucket: PlanBucket;
  readonly title: string;
  readonly targetWindow: 'Q1' | 'Q2' | 'Q3' | 'Q4' | 'Monthly';
  readonly measurableTarget: string;
  readonly exploratoryOnly: boolean;
  readonly linkedInsightIds: readonly InsightId[];
  readonly citations: readonly Citation[];
}

export interface NextYearPlan {
  readonly generatedFromRevision: number;
  readonly evidenceStrength: EvidenceStrength;
  readonly summary: string;
  readonly actions: readonly PlanAction[];
  readonly droppedDueToChallenges: readonly string[];
}

export interface PublicMonthlySummary {
  readonly month: MonthKey;
  readonly recordCount: number;
  readonly drainScore: number;
  readonly drainDrivers: readonly string[];
  readonly meetingHours: number;
  readonly recoveryHours: number;
  readonly totalSpend: number;
  readonly evidenceStrength: EvidenceStrength;
  readonly challengeAdjusted: boolean;
}

/** Strict allowlist-constructed projection: private records can never exist here. */
export interface ShareableProjection {
  readonly kind: 'shareable_projection_v1';
  readonly publicRecordCount: number;
  readonly publicMonths: readonly MonthKey[];
  readonly publicSourceKinds: readonly SourceKind[];
  readonly publicMonthlyMetrics: readonly PublicMonthlySummary[];
  readonly publicInsights: readonly Insight[];
  readonly publicPlanSummary: readonly Pick<PlanAction, 'bucket' | 'title' | 'targetWindow' | 'exploratoryOnly'>[];
  readonly evidenceStrength: EvidenceStrength;
  readonly admissionMessage: string;
}

export interface LeakViolation {
  readonly rule: 'source_id' | 'record_id' | 'file_name' | 'title_match' | 'excerpt_ngram';
  readonly detail: string;
}

export interface LeakCheckResult {
  readonly passed: boolean;
  readonly violations: readonly LeakViolation[];
}

export interface StoryChapter {
  readonly title: string;
  readonly body: string;
  readonly citationLabels: readonly string[];
}

export interface ShareableStory {
  readonly projection: ShareableProjection;
  readonly headline: string;
  readonly chapters: readonly StoryChapter[];
  readonly leakCheck: LeakCheckResult;
  readonly exportAllowed: boolean;
}

export interface RedactedPersistencePayload {
  readonly schemaVersion: 1;
  readonly savedAt: string;
  readonly sources: readonly SourceDocument[];
  readonly publicRecords: readonly NormalizedRecord[];
  readonly challenges: readonly ChallengeAdjustment[];
}

export interface AnalysisBundle {
  readonly revision: number;
  readonly coverage: CoverageAudit;
  readonly monthlyMetrics: readonly MonthlyMetric[];
  readonly insights: readonly Insight[];
  readonly plan: NextYearPlan;
  readonly shareableStory: ShareableStory;
  readonly excludedSourceIds: readonly SourceId[];
}

export interface LedgerState {
  readonly sources: readonly SourceDocument[];
  readonly records: readonly NormalizedRecord[];
  readonly challenges: readonly ChallengeAdjustment[];
  readonly qaHistory: readonly QaTurn[];
  readonly revision: number;
  readonly activeFixtureId: string | null;
  readonly persistenceEnabled: boolean;
}

export interface IngestFileResult {
  readonly source: SourceDocument;
  readonly records: readonly NormalizedRecord[];
  readonly warnings: readonly string[];
}
