import { ingestRawSource } from '../core/ingest';
import type { IngestFileResult, PrivacyLevel, SourceKind } from '../core/types';
import {
  FULL_YEAR_CALENDAR_ICS,
  FULL_YEAR_EXPENSES_CSV,
  FULL_YEAR_JOURNAL,
  FULL_YEAR_PROJECT_LOG_JSON,
  FULL_YEAR_RETRO_MD,
} from './fullYear';
import {
  PRIVACY_EDGE_CALENDAR_ICS,
  PRIVACY_EDGE_EXPENSES_CSV,
  PRIVACY_EDGE_FRONTMATTER_PRIVATE,
  PRIVACY_EDGE_PUBLIC_JOURNAL,
} from './privacyEdge';
import { SPARSE_EXPENSES_CSV, SPARSE_JOURNAL_MD } from './sparse';

export interface FixtureDefinition {
  readonly id: 'full-year' | 'sparse' | 'privacy-edge';
  readonly label: string;
  readonly description: string;
  readonly files: readonly {
    readonly fileName: string;
    readonly content: string;
    readonly defaultPrivacy?: PrivacyLevel;
    readonly kindHint?: SourceKind;
  }[];
}

export const FIXTURE_REGISTRY: readonly FixtureDefinition[] = [
  {
    id: 'full-year',
    label: 'Full Year (2026)',
    description:
      '12-month heterogeneous bundle: journal, .ics calendar, expenses CSV, project log, and retrospectives — includes drain peaks (Mar/Oct), July pivot, blind spot, and tagged private items.',
    files: [
      { fileName: 'journal_2026.md', content: FULL_YEAR_JOURNAL, kindHint: 'journal' },
      { fileName: 'calendar_2026.ics', content: FULL_YEAR_CALENDAR_ICS, kindHint: 'calendar' },
      { fileName: 'expenses_2026.csv', content: FULL_YEAR_EXPENSES_CSV, kindHint: 'expense_csv' },
      { fileName: 'project_log_2026.json', content: FULL_YEAR_PROJECT_LOG_JSON, kindHint: 'project_log' },
      { fileName: 'retro_2026.md', content: FULL_YEAR_RETRO_MD, kindHint: 'retrospective' },
    ],
  },
  {
    id: 'sparse',
    label: 'Sparse / Thin Evidence',
    description:
      'Deliberately thin dataset (4 records, 1 month, 2 source types). Triggers explicit Thin Evidence admissions, abstains from confident drain rankings, and marks plan items exploratory.',
    files: [
      { fileName: 'single_note.md', content: SPARSE_JOURNAL_MD, kindHint: 'journal' },
      { fileName: 'mini_expenses.csv', content: SPARSE_EXPENSES_CSV, kindHint: 'expense_csv' },
    ],
  },
  {
    id: 'privacy-edge',
    label: 'Privacy Edge Case',
    description:
      'Tests CLASS:PRIVATE, frontmatter private: true, inline [private] blocks, heuristic PII warnings, and a private-only legal dispute that must never leak into Shareable Story.',
    files: [
      { fileName: 'june_journal.md', content: PRIVACY_EDGE_PUBLIC_JOURNAL, kindHint: 'journal' },
      {
        fileName: 'legal_memo_private.md',
        content: PRIVACY_EDGE_FRONTMATTER_PRIVATE,
        defaultPrivacy: 'private',
        kindHint: 'journal',
      },
      { fileName: 'june_calendar.ics', content: PRIVACY_EDGE_CALENDAR_ICS, kindHint: 'calendar' },
      { fileName: 'june_expenses.csv', content: PRIVACY_EDGE_EXPENSES_CSV, kindHint: 'expense_csv' },
    ],
  },
];

export function loadFixture(id: FixtureDefinition['id']): readonly IngestFileResult[] {
  const def = FIXTURE_REGISTRY.find((f) => f.id === id);
  if (!def) {
    throw new Error(`Unknown fixture id: ${id}`);
  }
  return def.files.map((file) =>
    ingestRawSource({
      fileName: file.fileName,
      content: file.content,
      ...(file.defaultPrivacy ? { defaultPrivacy: file.defaultPrivacy } : {}),
      ...(file.kindHint ? { kindHint: file.kindHint } : {}),
    }),
  );
}
