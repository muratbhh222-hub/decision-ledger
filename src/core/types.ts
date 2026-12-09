export type DecisionSource = 'comment' | 'manual';

export type Decision = {
  readonly id: string;
  readonly projectKey: string;
  readonly issueKey: string;
  readonly commentId: string | null;
  readonly statement: string;
  readonly rationale: string | null;
  readonly authorAccountId: string | null;
  readonly decidedAt: string;
  readonly source: DecisionSource;
};

export type DetectedDecision = {
  readonly statement: string;
  readonly rationale: string | null;
};

export type ScoredDecision = {
  readonly decision: Decision;
  readonly score: number;
  readonly matchedTerms: readonly string[];
};
