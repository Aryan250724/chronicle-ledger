import type { PrivacyLevel, PrivacyReason } from '../types';

const INLINE_PRIVATE_TAG_RE = /(^|[\s,;(])(#private|@private|\[private\])([\s,;).!?]|$)/i;
const SENSITIVE_EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const SENSITIVE_PHONE_RE = /\b(?:\+?\d{1,3}[\s-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const SENSITIVE_ACCOUNT_RE = /\b(?:\d{4}[\s-]?){3}\d{4}\b|\b\d{3}-\d{2}-\d{4}\b/;
const SENSITIVE_TOPIC_RE =
  /\b(therapy|therapist|psychiatr|medication|diagnosis|biopsy|clinic|hospital|salary|payroll|divorce|bankrupt|ssn|passport|account\s*#?)\b/i;

export interface ClassificationResult {
  readonly privacy: PrivacyLevel;
  readonly privacyReasons: readonly PrivacyReason[];
  readonly heuristicWarnings: readonly string[];
}

export function detectHeuristicWarnings(text: string): readonly string[] {
  const warnings: string[] = [];
  if (SENSITIVE_EMAIL_RE.test(text)) warnings.push('possible_email');
  if (SENSITIVE_PHONE_RE.test(text)) warnings.push('possible_phone');
  if (SENSITIVE_ACCOUNT_RE.test(text)) warnings.push('possible_account_or_id');
  if (SENSITIVE_TOPIC_RE.test(text)) warnings.push('sensitive_personal_topic');
  return warnings;
}

export function hasInlinePrivateMarker(text: string): boolean {
  return INLINE_PRIVATE_TAG_RE.test(text);
}

export function classifyRecordPrivacy(params: {
  readonly fileDefault: PrivacyLevel;
  readonly text: string;
  readonly tags: readonly string[];
  readonly frontmatterPrivate?: boolean;
  readonly icsClass?: string;
}): ClassificationResult {
  const reasons: PrivacyReason[] = [];
  const combined = `${params.text} ${params.tags.join(' ')}`;

  if (params.fileDefault === 'private') {
    reasons.push('file_default');
  }
  if (params.frontmatterPrivate) {
    reasons.push('frontmatter');
  }
  if (params.icsClass && /^(PRIVATE|CONFIDENTIAL)$/i.test(params.icsClass.trim())) {
    reasons.push('ics_class_private');
  }
  if (
    hasInlinePrivateMarker(combined) ||
    params.tags.some((t) => /^(private|confidential|personal-private)$/i.test(t.trim()))
  ) {
    reasons.push('inline_tag');
  }

  const heuristicWarnings = detectHeuristicWarnings(combined);

  return {
    privacy: reasons.length > 0 ? 'private' : 'public',
    privacyReasons: reasons,
    heuristicWarnings,
  };
}

export function extractPrivateBlocksFromMarkdown(raw: string): {
  readonly publicSegments: readonly string[];
  readonly privateSegments: readonly string[];
} {
  const blockRe = /\[private\]([\s\S]*?)\[\/private\]/gi;
  const privateSegments: string[] = [];
  let publicText = raw;

  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(raw)) !== null) {
    const inner = match[1]?.trim();
    if (inner) {
      privateSegments.push(inner);
    }
  }
  publicText = publicText.replace(blockRe, '\n');

  const publicSegments = publicText
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  return { publicSegments, privateSegments };
}
