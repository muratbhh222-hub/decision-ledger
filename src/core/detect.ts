import type { DetectedDecision } from './types';

/** Phrases that mark a sentence as a decision that was actually made (English + German). */
const DECISION_MARKERS: readonly RegExp[] = [
  /^\s*(decision|decided|entscheidung|beschluss)\s*[:\-–]/i,
  /\bwe(?:'ve| have)? (?:decided|agreed|chosen|settled)\b/i,
  /\b(?:team|we) (?:will|'ll) go with\b/i,
  /\blet'?s go with\b/i,
  /\bwe(?:'re| are) going with\b/i,
  /\bagreed to\b/i,
  /\bfinal call\b/i,
  /\bwir haben (?:uns )?(?:entschieden|beschlossen|geeinigt|festgelegt)\b/i,
  /\bwir (?:nehmen|machen es mit|gehen mit)\b/i,
  /\b(?:ist )?beschlossen\b/i,
];

/** Phrases that look like a decision but say the opposite. */
const NOT_A_DECISION: readonly RegExp[] = [
  /\b(?:not|haven't|have not|hasn't|yet to be|still to be)\s+(?:yet\s+)?(?:decided|agreed)\b/i,
  /\bnoch nicht (?:entschieden|beschlossen|festgelegt)\b/i,
  /\bundecided\b/i,
];

/**
 * "as it" and "da" are only causal after a comma ("…, as it supports joins" / "…, da Billing Joins braucht").
 * Without one they are usually not a reason ("keep the API as it is", "dass wir da hart bleiben").
 */
const RATIONALE_SPLIT =
  /\s*(?:,\s*\b(?:as it|da)|(?:,\s*)?\b(?:because|since|due to|so that|weil|denn|damit))\b\s*/i;
const RATIONALE_SENTENCE = /^\s*(?:because|reason|why|rationale|grund|begründung|weil)\b\s*[:\-–]?\s*/i;
const PREFIX = /^\s*(?:decision|decided|entscheidung|beschluss)\s*[:\-–]\s*/i;

const MAX_STATEMENT = 280;
const MAX_RATIONALE = 400;

const splitSentences = (text: string): string[] =>
  text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);

const tidy = (value: string, max: number): string => {
  const cleaned = value.replace(/\s+/g, ' ').replace(/[\s,;:–-]+$/, '').trim();
  return cleaned.length > max ? `${cleaned.slice(0, max - 1).trimEnd()}…` : cleaned;
};

const isDecisionSentence = (sentence: string): boolean =>
  !sentence.trim().endsWith('?') &&
  DECISION_MARKERS.some((marker) => marker.test(sentence)) &&
  !NOT_A_DECISION.some((negation) => negation.test(sentence));

/**
 * Finds the first sentence in a comment that records a decision.
 * Returns null when the comment contains no decision, so ordinary chatter is never stored.
 */
export const detectDecision = (text: string): DetectedDecision | null => {
  const sentences = splitSentences(text);
  const index = sentences.findIndex(isDecisionSentence);
  if (index === -1) return null;

  const sentence = sentences[index].replace(PREFIX, '');
  const [head, ...reasonParts] = sentence.split(RATIONALE_SPLIT);
  const inlineReason = reasonParts.join(' ').trim();
  const next = sentences[index + 1];
  const followingReason = next && RATIONALE_SENTENCE.test(next) ? next.replace(RATIONALE_SENTENCE, '') : '';
  const rationale = inlineReason || followingReason;

  const statement = tidy(head, MAX_STATEMENT);
  if (statement.length < 8) return null;
  return { statement, rationale: rationale ? tidy(rationale, MAX_RATIONALE) : null };
};
