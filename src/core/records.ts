import type { Decision, DecisionSource, DetectedDecision } from './types';

const ISSUE_KEY = /^([A-Z][A-Z0-9_]+)-\d+$/;

export const projectKeyOf = (issueKey: string): string | null => ISSUE_KEY.exec(issueKey)?.[1] ?? null;

export const STORAGE_PREFIX = 'decision:';

/** `decision:PROJ:PROJ-12:<id>`; the trailing colon keeps PROJ-1 from matching PROJ-12. */
export const projectPrefix = (projectKey: string): string => `${STORAGE_PREFIX}${projectKey}:`;
export const issuePrefix = (issueKey: string): string =>
  `${projectPrefix(projectKeyOf(issueKey) ?? 'UNKNOWN')}${issueKey}:`;
export const storageKey = (decision: Decision): string => `${issuePrefix(decision.issueKey)}${decision.id}`;

type BuildInput = {
  readonly issueKey: string;
  readonly detected: DetectedDecision;
  readonly source: DecisionSource;
  readonly commentId?: string | null;
  readonly authorAccountId?: string | null;
  readonly decidedAt: string;
};

/** Comment decisions get a stable id from the comment, so an edited comment overwrites instead of duplicating. */
export const buildDecision = (input: BuildInput): Decision | null => {
  const projectKey = projectKeyOf(input.issueKey);
  if (!projectKey) return null;
  const id = input.commentId
    ? `c${input.commentId}`
    : `m${Date.parse(input.decidedAt).toString(36)}${input.detected.statement.length.toString(36)}`;
  return {
    id,
    projectKey,
    issueKey: input.issueKey,
    commentId: input.commentId ?? null,
    statement: input.detected.statement,
    rationale: input.detected.rationale,
    authorAccountId: input.authorAccountId ?? null,
    decidedAt: input.decidedAt,
    source: input.source,
  };
};

const formatDate = (iso: string): string => iso.slice(0, 10);

/** One line the Rovo agent can quote back: what, why, where, when. */
export const describeDecision = (decision: Decision): string => {
  const why = decision.rationale ? ` Why: ${decision.rationale}.` : ' No reason was written down.';
  return `${decision.statement}.${why} (${decision.issueKey}, ${formatDate(decision.decidedAt)})`.replace(/\.\./g, '.');
};
