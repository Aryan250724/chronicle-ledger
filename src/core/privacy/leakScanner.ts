import type { LeakCheckResult, LeakViolation, NormalizedRecord } from '../types';

function normalizeForScan(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'have',
  'was',
  'were',
  'been',
  'into',
  'about',
  'after',
  'before',
  'over',
  'very',
  'just',
  'more',
  'some',
  'week',
  'month',
  'year',
  'days',
  'time',
  'notes',
  'note',
  'private',
]);

function extractDistinctiveNgrams(text: string, size = 4): Set<string> {
  const tokens = normalizeForScan(text)
    .split(' ')
    .filter((t) => t.length >= 2);
  const ngrams = new Set<string>();
  for (let i = 0; i <= tokens.length - size; i += 1) {
    const slice = tokens.slice(i, i + size);
    const nonStopCount = slice.filter((t) => !STOP_WORDS.has(t)).length;
    if (nonStopCount >= 2) {
      ngrams.add(slice.join(' '));
    }
  }
  return ngrams;
}

/**
 * Defense-in-depth post-generation leak scanner.
 * Fails closed: returns passed=false if ANY private identifier, unique title,
 * private-only filename, or distinctive 4-gram from a private record appears
 * inside the output text. Violation messages never echo private content back.
 */
export function verifyNoPrivateLeak(
  outputText: string,
  allRecords: readonly NormalizedRecord[],
): LeakCheckResult {
  const privateRecords = allRecords.filter((r) => r.privacy === 'private');
  if (privateRecords.length === 0) {
    return { passed: true, violations: [] };
  }

  const publicRecords = allRecords.filter((r) => r.privacy === 'public');
  const publicSourceIds = new Set(publicRecords.map((r) => r.sourceId));
  const publicFileNames = new Set(publicRecords.map((r) => r.fileName.toLowerCase()));
  const publicTitles = new Set(publicRecords.map((r) => normalizeForScan(r.title)));
  const publicNgrams = new Set<string>();
  for (const pub of publicRecords) {
    for (const gram of extractDistinctiveNgrams(`${pub.title} ${pub.text}`)) {
      publicNgrams.add(gram);
    }
  }

  const lowerOutput = outputText.toLowerCase();
  const normalizedOutput = normalizeForScan(outputText);
  const violations: LeakViolation[] = [];
  const seen = new Set<string>();

  const pushOnce = (violation: LeakViolation): void => {
    const key = `${violation.rule}:${violation.detail}`;
    if (!seen.has(key)) {
      seen.add(key);
      violations.push(violation);
    }
  };

  for (const priv of privateRecords) {
    // 1. Exact private recordId
    if (priv.id.length >= 6 && lowerOutput.includes(priv.id.toLowerCase())) {
      pushOnce({
        rule: 'record_id',
        detail: 'Output references a private record identifier.',
      });
    }

    // 2. Private-only sourceId
    if (
      !publicSourceIds.has(priv.sourceId) &&
      priv.sourceId.length >= 6 &&
      lowerOutput.includes(priv.sourceId.toLowerCase())
    ) {
      pushOnce({
        rule: 'source_id',
        detail: 'Output references a private-only source identifier.',
      });
    }

    // 3. Private-only filename
    if (
      !publicFileNames.has(priv.fileName.toLowerCase()) &&
      priv.fileName.length >= 6 &&
      lowerOutput.includes(priv.fileName.toLowerCase())
    ) {
      pushOnce({
        rule: 'file_name',
        detail: 'Output mentions a private-only filename.',
      });
    }

    // 4. Unique private title (>= 12 normalized chars)
    const normTitle = normalizeForScan(priv.title);
    if (
      normTitle.length >= 12 &&
      !publicTitles.has(normTitle) &&
      normalizedOutput.includes(normTitle)
    ) {
      pushOnce({
        rule: 'title_match',
        detail: 'Output matches a private entry title.',
      });
    }

    // 5. Distinctive 4-gram overlap unique to private text
    const privNgrams = extractDistinctiveNgrams(`${priv.title} ${priv.text}`);
    for (const gram of privNgrams) {
      if (!publicNgrams.has(gram) && normalizedOutput.includes(gram)) {
        pushOnce({
          rule: 'excerpt_ngram',
          detail: 'Output contains a distinctive phrase from a private record.',
        });
        break;
      }
    }
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}
