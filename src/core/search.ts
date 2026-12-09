import type { Decision, ScoredDecision } from './types';

const STOPWORDS = new Set(
  (
    'the a an and or but to of in on for with we our us is are was were be been it this that these those ' +
    'will would should could can do does did have has had not no yes from by at as so if then than into ' +
    'go going use using decide decided decision agreed agree team let lets just also about what why which who how ' +
    'der die das und oder aber zu von im in am an auf für mit wir uns ist sind war waren sein es dies diese ' +
    'wird werden sollte kann haben hat nicht kein ja aus bei als so wenn dann über was warum welche wer wie ' +
    'entschieden entscheidung beschlossen nehmen'
  ).split(' '),
);

const MIN_TERM = 3;

/** Lower-cased, de-duplicated content words, so "Postgres" in a question matches "postgres" in a decision. */
export const tokenize = (text: string): readonly string[] => [
  ...new Set(
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^a-z0-9äöüß]+/)
      .filter((term) => term.length >= MIN_TERM && !STOPWORDS.has(term)),
  ),
];

const decisionTerms = (decision: Decision): readonly string[] =>
  tokenize(`${decision.statement} ${decision.rationale ?? ''} ${decision.issueKey}`);

const score = (decision: Decision, queryTerms: readonly string[]): ScoredDecision => {
  const terms = new Set(decisionTerms(decision));
  const matchedTerms = queryTerms.filter((term) => terms.has(term));
  return { decision, score: queryTerms.length === 0 ? 0 : matchedTerms.length / queryTerms.length, matchedTerms };
};

const byScoreThenNewest = (a: ScoredDecision, b: ScoredDecision): number =>
  b.score - a.score || b.decision.decidedAt.localeCompare(a.decision.decidedAt);

/** Decisions that share content words with the query, best match first. */
export const searchDecisions = (
  decisions: readonly Decision[],
  query: string,
  limit = 5,
): readonly ScoredDecision[] => {
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) {
    return [...decisions]
      .sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))
      .slice(0, limit)
      .map((decision) => ({ decision, score: 0, matchedTerms: [] }));
  }
  return decisions
    .map((decision) => score(decision, queryTerms))
    .filter((scored) => scored.matchedTerms.length > 0)
    .sort(byScoreThenNewest)
    .slice(0, limit);
};

const RELATED_MIN_TERMS = 2;

/**
 * Earlier decisions a new proposal touches. Needs at least two shared content words so a single
 * common word like "api" does not flag half the backlog.
 */
export const findRelatedDecisions = (
  decisions: readonly Decision[],
  proposal: string,
  limit = 3,
): readonly ScoredDecision[] =>
  searchDecisions(decisions, proposal, decisions.length)
    .filter((scored) => scored.matchedTerms.length >= RELATED_MIN_TERMS)
    .slice(0, limit);
