import { describe, expect, it } from 'vitest';
import { runAnalysisPipeline } from '../src/core/analytics/pipeline';
import { exportStoryToMarkdown } from '../src/core/export/markdown';
import { RedactionGate } from '../src/core/privacy/redactionGate';
import { createChallengeId } from '../src/core/store/ledgerReducer';
import { loadFixture } from '../src/fixtures';

describe('RedactionGate & Privacy Boundary', () => {
  it('excludes all private items and private-only themes from Shareable Story (privacy-edge)', () => {
    const records = loadFixture('privacy-edge').flatMap((r) => r.records);
    const analysis = runAnalysisPipeline({ records, challenges: [], revision: 1 });

    expect(analysis.shareableStory.exportAllowed).toBe(true);
    expect(analysis.shareableStory.leakCheck.passed).toBe(true);

    const md = exportStoryToMarkdown(analysis.shareableStory);
    expect(md).not.toMatch(/Oakridge/i);
    expect(md).not.toMatch(/Mortgage/i);
    expect(md).not.toMatch(/HarringtonLaw/i);
    expect(md).not.toMatch(/4111-2222-3333-4444/);
    expect(md).not.toMatch(/alex\.broker@example-mail\.com/);
    expect(md).not.toMatch(/legal_memo_private\.md/i);
    // Must not leak hidden-count hints
    expect(md).not.toMatch(/hidden|excluded\s+\d+\s+private/i);
  });

  it('detects heuristic PII warnings in public records for audit', () => {
    const records = loadFixture('privacy-edge').flatMap((r) => r.records);
    const flagged = records.filter((r) => r.privacy === 'public' && r.heuristicWarnings.length > 0);
    expect(flagged.length).toBeGreaterThanOrEqual(1);
    expect(flagged.some((r) => r.heuristicWarnings.includes('possible_email'))).toBe(true);
  });

  it('blocks leak check if output echoes a private record phrase or ID', () => {
    const records = loadFixture('privacy-edge').flatMap((r) => r.records);
    const priv = records.find((r) => r.privacy === 'private' && r.text.includes('Oakridge'))!;
    expect(priv).toBeDefined();

    const leakedText = `Summary accidentally mentions Oakridge Mortgage Dispute settlement terms.`;
    const leak = RedactionGate.verifyLeak(leakedText, records);
    expect(leak.passed).toBe(false);
    expect(leak.violations.length).toBeGreaterThan(0);
    // Violation detail must NOT echo private text back
    expect(JSON.stringify(leak.violations)).not.toContain('Oakridge');
  });

  it('strips private records from full-year Shareable Story and optional persistence payload', () => {
    const results = loadFixture('full-year');
    const sources = results.map((r) => r.source);
    const records = results.flatMap((r) => r.records);
    const analysis = runAnalysisPipeline({ records, challenges: [], revision: 1 });

    const md = exportStoryToMarkdown(analysis.shareableStory);
    expect(analysis.shareableStory.exportAllowed).toBe(true);
    expect(md).not.toMatch(/Riverside Cardiology/i);
    expect(md).not.toMatch(/cousin Maya/i);
    expect(md).not.toMatch(/Dr Patel/i);
    expect(md).not.toMatch(/SterlingWealth/i);
    expect(md).not.toMatch(/OakClinic/i);

    const persisted = RedactionGate.redactForPersistence({
      sources,
      records,
      challenges: [
        {
          id: createChallengeId(),
          createdAt: new Date().toISOString(),
          action: { type: 'mark_private', recordId: records[0]!.id },
          userNote: 'Keep private',
        },
      ],
    });
    expect(persisted.publicRecords.every((r) => r.privacy === 'public')).toBe(true);
    expect(persisted.challenges.some((c) => c.action.type === 'mark_private')).toBe(false);
  });
});
