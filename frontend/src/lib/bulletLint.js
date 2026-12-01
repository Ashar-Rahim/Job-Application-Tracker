/**
 * Client-side mirror of the backend scorer's bullet rules
 * (backend/apps/resumes/services/resume_scorer.py + keywords.py), so writers get
 * instant per-bullet feedback while typing. The server remains the source of truth.
 */
export const ACTION_VERBS = new Set(
  `accelerated achieved architected automated boosted built championed coached consolidated created cut
  decreased delivered deployed designed developed directed drove eliminated enabled engineered established
  expanded generated grew headed implemented improved increased initiated integrated introduced launched
  led maintained managed mentored migrated modernized negotiated optimized orchestrated overhauled owned
  pioneered produced published rebuilt redesigned reduced refactored resolved revamped saved scaled secured
  shipped simplified spearheaded standardized streamlined strengthened tested trained transformed tripled
  doubled unified upgraded won wrote analyzed authored coordinated defined facilitated forecasted modeled
  oversaw partnered prototyped researched restructured`.split(/\s+/),
);

export const WEAK_PHRASES = [
  "responsible for",
  "duties included",
  "worked on",
  "helped with",
  "helped to",
  "assisted with",
  "assisted in",
  "involved in",
  "participated in",
  "tasked with",
];

// Same shapes as the backend METRIC_RE: %, currency, 3x / 40k / 2M, 2+ digit numbers, "10+".
const METRIC_RE = /(\d+(\.\d+)?\s?%|[$€£₹]\s?\d|\b\d+(\.\d+)?\s?(x|k|m|b|mm|bn)\b|\b\d{2,}\b|\b\d+\+)/i;
const WORD_RE = /[A-Za-z][A-Za-z'+#./-]*/g;

export const BULLET_WORDS = { min: 8, max: 30 };

export function words(text = "") {
  return text.match(WORD_RE) ?? [];
}

/**
 * @returns {{ empty, verb, firstWord, metric, weak, wordCount, length: "short"|"ok"|"long", ok }}
 */
export function lintBullet(text = "") {
  const trimmed = text.trim();
  const w = words(trimmed);
  const firstWord = (w[0] ?? "").toLowerCase();
  const lower = trimmed.toLowerCase();
  const weak = WEAK_PHRASES.find((p) => lower.includes(p)) ?? null;
  const wordCount = w.length;
  const length = wordCount < BULLET_WORDS.min ? "short" : wordCount > BULLET_WORDS.max ? "long" : "ok";
  const verb = ACTION_VERBS.has(firstWord);
  const metric = METRIC_RE.test(trimmed);
  return {
    empty: trimmed.length === 0,
    verb,
    firstWord,
    metric,
    weak,
    wordCount,
    length,
    ok: verb && metric && !weak && length === "ok",
  };
}

/** Aggregate for a whole section: how many bullets pass each rule. */
export function lintBullets(bullets = []) {
  const results = bullets.filter((b) => b && b.trim()).map(lintBullet);
  const count = (pred) => results.filter(pred).length;
  return {
    total: results.length,
    withVerb: count((r) => r.verb),
    withMetric: count((r) => r.metric),
    weak: count((r) => r.weak),
    goodLength: count((r) => r.length === "ok"),
  };
}

export const SUMMARY_WORDS = { min: 30, max: 80 };
