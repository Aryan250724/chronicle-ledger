import { z } from 'zod';

export const SourceKindSchema = z.enum([
  'journal',
  'calendar',
  'expense_csv',
  'activity_csv',
  'project_log',
  'retrospective',
]);

export const PrivacyLevelSchema = z.enum(['public', 'private']);

export const PrivacyReasonSchema = z.enum([
  'user_marked',
  'file_default',
  'ics_class_private',
  'inline_tag',
  'frontmatter',
  'sensitive_heuristic',
]);

export const EvidenceStrengthSchema = z.enum(['strong', 'moderate', 'thin']);

export const MonthKeySchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected YYYY-MM month key');

export const RecordNumericSchema = z.object({
  energyScore: z.number().min(-2).max(2).optional(),
  durationMinutes: z.number().min(0).max(24 * 60 * 14).optional(),
  amount: z.number().finite().optional(),
  currency: z.string().min(1).max(8).optional(),
  sentiment: z.number().min(-1).max(1).optional(),
});

export const NormalizedRecordSchema = z.object({
  id: z.string().min(1),
  sourceId: z.string().min(1),
  sourceKind: SourceKindSchema,
  fileName: z.string().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  month: MonthKeySchema,
  location: z.object({
    type: z.enum(['row', 'line_range', 'event', 'entry']),
    ref: z.string().min(1).max(80),
  }),
  title: z.string().max(240),
  text: z.string().max(4000),
  numeric: RecordNumericSchema,
  tags: z.array(z.string().max(64)).max(32),
  privacy: PrivacyLevelSchema,
  privacyReasons: z.array(PrivacyReasonSchema),
  heuristicWarnings: z.array(z.string().max(64)),
});

export const SourceDocumentSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1).max(200),
  kind: SourceKindSchema,
  byteSize: z.number().int().min(0).max(5 * 1024 * 1024),
  ingestedAt: z.string().min(1),
  defaultPrivacy: PrivacyLevelSchema,
  contentHash: z.string().min(1).max(128),
  warnings: z.array(z.string().max(300)),
});

export const ChallengeActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('dispute'),
    reason: z.string().min(3).max(400),
  }),
  z.object({
    type: z.literal('reframe'),
    newInterpretation: z.string().min(3).max(600),
    drainDelta: z.number().min(-60).max(60).optional(),
  }),
  z.object({
    type: z.literal('exclude_source'),
    sourceId: z.string().min(1),
    reason: z.string().min(3).max(300),
  }),
  z.object({
    type: z.literal('reweight_record'),
    recordId: z.string().min(1),
    weight: z.union([z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)]),
  }),
  z.object({
    type: z.literal('mark_private'),
    recordId: z.string().min(1),
  }),
]);

export const ChallengeAdjustmentSchema = z.object({
  id: z.string().min(1),
  targetInsightId: z.string().min(1).optional(),
  targetMonth: MonthKeySchema.optional(),
  createdAt: z.string().min(1),
  action: ChallengeActionSchema,
  userNote: z.string().max(500),
});

export const RedactedPersistencePayloadSchema = z.object({
  schemaVersion: z.literal(1),
  savedAt: z.string().min(1),
  sources: z.array(SourceDocumentSchema),
  publicRecords: z.array(NormalizedRecordSchema),
  challenges: z.array(ChallengeAdjustmentSchema),
});

export const LlmQaRequestSchema = z.object({
  question: z.string().min(2).max(500),
  evidenceStrength: EvidenceStrengthSchema,
  admissionMessage: z.string().max(400),
  challengeCount: z.number().int().min(0).max(500),
  publicSnippets: z
    .array(
      z.object({
        recordId: z.string().min(1),
        sourceId: z.string().min(1),
        fileName: z.string().min(1),
        date: z.string().min(1),
        locationRef: z.string().min(1),
        excerpt: z.string().max(240),
      }),
    )
    .max(24),
  monthlyDigest: z
    .array(
      z.object({
        month: MonthKeySchema,
        recordCount: z.number().int().min(0),
        drainScore: z.number().min(0).max(100),
        meetingHours: z.number().min(0),
        totalSpend: z.number().min(0),
        drivers: z.array(z.string().max(120)).max(6),
      }),
    )
    .max(24),
});

export const LlmQaResponseSchema = z.object({
  answer: z.string().min(1).max(1600),
  citedRecordIds: z.array(z.string().min(1)).max(20),
  evidenceStrength: EvidenceStrengthSchema,
  thinAdmission: z.string().max(400).optional(),
});
