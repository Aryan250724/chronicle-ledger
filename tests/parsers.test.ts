import { describe, expect, it } from 'vitest';
import { ingestRawSource } from '../src/core/ingest';

describe('Heterogeneous parsers', () => {
  it('parses markdown journals with [private] blocks and line ranges', () => {
    const md = `## 2026-03-04 - Sprint Kickoff
energy: 2/5
Stressed by back-to-back calls. #crunch

[private]
Confidential doctor appointment regarding migraines.
[/private]`;
    const result = ingestRawSource({ fileName: 'journal.md', content: md });
    expect(result.warnings).toHaveLength(0);
    expect(result.records).toHaveLength(2);
    const pub = result.records.find((r) => r.privacy === 'public');
    const priv = result.records.find((r) => r.privacy === 'private');
    expect(pub?.date).toBe('2026-03-04');
    expect(pub?.numeric.energyScore).toBe(-1);
    expect(priv?.privacyReasons).toContain('inline_tag');
    expect(pub?.text).not.toContain('migraines');
  });

  it('parses RFC 4180 CSV with CRLF, quotes, and exact 1-based row refs', () => {
    const csv =
      'date,category,merchant,amount,currency,notes,privacy\r\n' +
      '2026-03-10,delivery,"Late, Night Eats",42.50,USD,"crunch ""week""",public\r\n' +
      '2026-03-12,health_private,Clinic,180.00,USD,#private visit,private\r\n';
    const result = ingestRawSource({ fileName: 'expenses.csv', content: csv });
    expect(result.source.kind).toBe('expense_csv');
    expect(result.records).toHaveLength(2);
    expect(result.records[0]?.location.ref).toBe('row 2');
    expect(result.records[0]?.title).toBe('Late, Night Eats');
    expect(result.records[0]?.numeric.amount).toBe(42.5);
    expect(result.records[1]?.location.ref).toBe('row 3');
    expect(result.records[1]?.privacy).toBe('private');
  });

  it('parses ICS calendar events and respects CLASS:PRIVATE / CLASS:CONFIDENTIAL', () => {
    const ics = [
      'BEGIN:VCALENDAR',
      'BEGIN:VEVENT',
      'UID:pub-1',
      'DTSTART:20260501T090000Z',
      'DTEND:20260501T110000Z',
      'SUMMARY:Deep Work Block',
      'END:VEVENT',
      'BEGIN:VEVENT',
      'UID:priv-1',
      'DTSTART:20260502T140000Z',
      'DTEND:20260502T150000Z',
      'SUMMARY:Therapy Session',
      'CLASS:PRIVATE',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\n');
    const result = ingestRawSource({ fileName: 'cal.ics', content: ics });
    expect(result.source.kind).toBe('calendar');
    expect(result.records).toHaveLength(2);
    expect(result.records[0]?.numeric.durationMinutes).toBe(120);
    expect(result.records[1]?.privacy).toBe('private');
    expect(result.records[1]?.privacyReasons).toContain('ics_class_private');
  });

  it('rejects unsupported file extensions cleanly', () => {
    const result = ingestRawSource({ fileName: 'script.exe', content: 'binary' });
    expect(result.records).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/Unsupported extension/);
  });

  it('warns cleanly on malformed JSON project logs', () => {
    const result = ingestRawSource({ fileName: 'project.json', content: '{not json' });
    expect(result.records).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/Invalid JSON/);
  });
});
