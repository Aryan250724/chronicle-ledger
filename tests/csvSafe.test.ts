import { describe, expect, it } from 'vitest';
import { escapeCsvCell, serializeSafeCsv } from '../src/core/export/csvSafe';

describe('CSV formula injection neutralization', () => {
  it('prefixes dangerous leading characters with a single quote', () => {
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(escapeCsvCell('+cmd|/c calc')).toBe("'+cmd|/c calc");
    expect(escapeCsvCell('-10+20')).toBe("'-10+20");
    expect(escapeCsvCell('@IMPORTXML()')).toBe("'@IMPORTXML()");
    expect(escapeCsvCell('safe text')).toBe('safe text');
    expect(escapeCsvCell('hello, "world"')).toBe('"hello, ""world"""');
  });

  it('serializes safe headers and rows', () => {
    const csv = serializeSafeCsv(['col', 'note'], [['ok', '=HYPERLINK("http://evil")']]);
    expect(csv).toBe('col,note\nok,"\'=HYPERLINK(""http://evil"")"');
  });
});
