import { describe, expect, it } from 'vitest';
import { runAnalysisPipeline } from '../src/core/analytics/pipeline';
import { answerQuestionLocally } from '../src/core/analytics/qa';
import { loadFixture } from '../src/fixtures';

describe('Evidence strength, citations, and Thin Evidence admissions', () => {
  it('triggers explicit Thin Evidence state with actual counts on sparse fixture', () => {
    const records = loadFixture('sparse').flatMap((r) => r.records);
    const analysis = runAnalysisPipeline({ records, challenges: [], revision: 1 });

    expect(analysis.coverage.isThin).toBe(true);
    expect(analysis.coverage.evidenceStrength).toBe('thin');
    expect(analysis.coverage.totalRecords).toBe(4);
    expect(analysis.coverage.distinctMonths).toEqual(['2026-11']);
    expect(analysis.coverage.admissionMessage).toContain('4 records');
    expect(analysis.coverage.admissionMessage).toContain('1 month');
    expect(analysis.insights[0]?.evidenceStrength).toBe('thin');
    expect(analysis.plan.actions.every((a) => a.exploratoryOnly)).toBe(true);

    const qa = answerQuestionLocally({
      question: 'Which months drained me most, and why?',
      records,
      analysis,
      challengeCount: 0,
    });
    expect(qa.evidenceStrength).toBe('thin');
    expect(qa.thinAdmission).toBeDefined();
    expect(qa.answer).toMatch(/cannot answer/i);
  });

  it('produces strong cited insights and answers drain-month Q&A on full-year fixture', () => {
    const records = loadFixture('full-year').flatMap((r) => r.records);
    const analysis = runAnalysisPipeline({ records, challenges: [], revision: 1 });

    expect(analysis.coverage.isThin).toBe(false);
    expect(analysis.coverage.evidenceStrength).toBe('strong');
    expect(analysis.insights.length).toBeGreaterThanOrEqual(3);

    const validIds = new Set(records.map((r) => r.id));
    for (const ins of analysis.insights) {
      expect(ins.citations.length).toBeGreaterThan(0);
      for (const cite of ins.citations) {
        expect(validIds.has(cite.recordId)).toBe(true);
      }
    }

    const qa = answerQuestionLocally({
      question: 'Which months drained me most, and why?',
      records,
      analysis,
      challengeCount: 0,
    });
    expect(qa.evidenceStrength).not.toBe('thin');
    expect(qa.answer).toContain('2026-03');
    expect(qa.answer).toContain('2026-10');
    expect(qa.citations.length).toBeGreaterThan(0);
  });
});
