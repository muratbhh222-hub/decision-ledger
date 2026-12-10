import { detectDecision } from './detect';
import { buildDecision, describeDecision, projectKeyOf } from './records';
import { findRelatedDecisions, searchDecisions } from './search';
import type { Decision } from './types';

/** Everything the ledger needs from Forge and Jira, injected so the flow is testable without a site. */
export type LedgerPort = {
  readonly save: (decision: Decision) => Promise<void>;
  readonly remove: (decision: Pick<Decision, 'issueKey' | 'id'>) => Promise<void>;
  readonly forIssue: (issueKey: string) => Promise<Decision[]>;
  readonly forProject: (projectKey: string) => Promise<Decision[]>;
  readonly all: () => Promise<Decision[]>;
  readonly comments: (
    issueKey: string,
  ) => Promise<ReadonlyArray<{ id: string; text: string; authorAccountId: string | null; created: string }>>;
  readonly issueText: (issueKey: string) => Promise<string>;
  /** Plain text of one comment; used when a Jira event arrives without the comment body. */
  readonly commentText: (issueKey: string, commentId: string) => Promise<string>;
  readonly comment: (issueKey: string, text: string) => Promise<void>;
};

export type CommentEvent = {
  readonly selfGenerated?: boolean;
  readonly issue?: { readonly key?: string };
  readonly comment?: {
    readonly id?: string;
    readonly body?: unknown;
    readonly created?: string;
    readonly updated?: string;
    readonly author?: { readonly accountId?: string };
  };
};

export type CommentOutcome = 'stored' | 'removed' | 'ignored';

const MAX_TEXT = 2000;
const clean = (value: unknown, max = MAX_TEXT): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/**
 * New or edited comment. Stores it when it records a decision; removes the stored entry when an
 * edit took the decision out again, so the ledger never keeps something the team walked back.
 */
export const handleCommentEvent = async (
  port: LedgerPort,
  event: CommentEvent,
  toText: (body: unknown) => string,
): Promise<CommentOutcome> => {
  const issueKey = event.issue?.key;
  const commentId = event.comment?.id;
  if (event.selfGenerated || !issueKey || !commentId) return 'ignored';

  const inlineText = toText(event.comment?.body);
  const text = inlineText || (await port.commentText(issueKey, commentId));
  const detected = detectDecision(text);
  if (!detected) {
    const existing = await port.forIssue(issueKey);
    if (!existing.some((decision) => decision.commentId === commentId)) return 'ignored';
    await port.remove({ issueKey, id: `c${commentId}` });
    return 'removed';
  }
  const decision = buildDecision({
    issueKey,
    detected,
    source: 'comment',
    commentId,
    authorAccountId: event.comment?.author?.accountId ?? null,
    decidedAt: event.comment?.created ?? new Date().toISOString(),
  });
  if (!decision) return 'ignored';
  await port.save(decision);
  return 'stored';
};

export type CommentDeletedEvent = {
  readonly issue?: { readonly key?: string };
  readonly comment?: { readonly id?: string };
};

/** Deleted comment: the decision it recorded goes too, so the ledger never outlives its source. */
export const handleCommentDeleted = async (port: LedgerPort, event: CommentDeletedEvent): Promise<CommentOutcome> => {
  const issueKey = event.issue?.key;
  const commentId = event.comment?.id;
  if (!issueKey || !commentId) return 'ignored';
  const existing = await port.forIssue(issueKey);
  if (!existing.some((decision) => decision.commentId === commentId)) return 'ignored';
  await port.remove({ issueKey, id: `c${commentId}` });
  return 'removed';
};

/** Whether the person asking may see a project. Rovo and MCP callers only get decisions they could read in Jira. */
export type ProjectAccess = (projectKey: string) => boolean;

const ALLOW_ALL: ProjectAccess = () => true;

type Scope = { readonly projectKey?: unknown; readonly issueKey?: unknown };

const decisionsInScope = async (port: LedgerPort, scope: Scope, canSee: ProjectAccess): Promise<Decision[]> => {
  const projectKey = clean(scope.projectKey, 20).toUpperCase() || projectKeyOf(clean(scope.issueKey, 40));
  const decisions = projectKey ? await port.forProject(projectKey) : await port.all();
  return decisions.filter((decision) => canSee(decision.projectKey));
};

export type Answer = {
  readonly found: number;
  readonly decisions: readonly string[];
  readonly note: string;
};

export const answerQuestion = async (
  port: LedgerPort,
  input: Scope & { readonly question?: unknown },
  canSee: ProjectAccess = ALLOW_ALL,
): Promise<Answer> => {
  const decisions = await decisionsInScope(port, input, canSee);
  const matches = searchDecisions(decisions, clean(input.question));
  if (matches.length === 0) {
    return {
      found: 0,
      decisions: [],
      note: decisions.length === 0
        ? 'The ledger has no decisions for this scope yet.'
        : 'No recorded decision matches. Say so plainly instead of guessing.',
    };
  }
  return {
    found: matches.length,
    decisions: matches.map((match) => describeDecision(match.decision)),
    note: 'Quote the decision, its reason and the issue key. Do not invent reasons that are not listed.',
  };
};

export type LogResult = { readonly ok: true; readonly decision: string } | { readonly ok: false; readonly error: string };

export const logDecision = async (
  port: LedgerPort,
  input: { issueKey?: unknown; statement?: unknown; rationale?: unknown; accountId?: string | null },
  now: Date,
  canSee: ProjectAccess = ALLOW_ALL,
): Promise<LogResult> => {
  const issueKey = clean(input.issueKey, 40).toUpperCase();
  const statement = clean(input.statement, 280);
  const rationale = clean(input.rationale, 400);
  const projectKey = projectKeyOf(issueKey);
  if (!projectKey) return { ok: false, error: 'A valid Jira issue key like DEV-12 is required.' };
  if (!canSee(projectKey)) return { ok: false, error: `You don't have access to project ${projectKey}.` };
  if (statement.length < 8) return { ok: false, error: 'Describe the decision in at least a short sentence.' };

  const decision = buildDecision({
    issueKey,
    detected: { statement, rationale: rationale || null },
    source: 'manual',
    authorAccountId: input.accountId ?? null,
    decidedAt: now.toISOString(),
  });
  if (!decision) return { ok: false, error: 'Could not build the decision.' };
  await port.save(decision);
  await port.comment(issueKey, `📌 Logged to Decision Ledger: ${describeDecision(decision)}`);
  return { ok: true, decision: describeDecision(decision) };
};

export type ConflictCheck = { readonly related: readonly string[]; readonly note: string };

export const checkProposal = async (
  port: LedgerPort,
  input: Scope & { readonly proposal?: unknown },
  canSee: ProjectAccess = ALLOW_ALL,
): Promise<ConflictCheck> => {
  const related = findRelatedDecisions(await decisionsInScope(port, input, canSee), clean(input.proposal));
  return {
    related: related.map((match) => describeDecision(match.decision)),
    note: related.length
      ? 'These earlier decisions touch the proposal. Point out where it may contradict them.'
      : 'No earlier decision touches this proposal.',
  };
};

export const scanIssue = async (port: LedgerPort, issueKey: string): Promise<{ scanned: number; stored: number }> => {
  const comments = await port.comments(issueKey);
  const decisions = comments
    .map((comment) => {
      const detected = detectDecision(comment.text);
      return detected
        ? buildDecision({
            issueKey,
            detected,
            source: 'comment',
            commentId: comment.id,
            authorAccountId: comment.authorAccountId,
            decidedAt: comment.created,
          })
        : null;
    })
    .filter((decision): decision is Decision => decision !== null);
  await Promise.all(decisions.map((decision) => port.save(decision)));
  return { scanned: comments.length, stored: decisions.length };
};

export type IssueView = {
  readonly issueKey: string;
  readonly decisions: readonly Decision[];
  readonly related: readonly Decision[];
};

/** Decisions made on this issue, plus earlier ones elsewhere in the project that this issue touches. */
export const issueView = async (port: LedgerPort, issueKey: string): Promise<IssueView> => {
  const projectKey = projectKeyOf(issueKey);
  const [own, project, text] = await Promise.all([
    port.forIssue(issueKey),
    projectKey ? port.forProject(projectKey) : Promise.resolve([]),
    port.issueText(issueKey),
  ]);
  const others = project.filter((decision) => decision.issueKey !== issueKey);
  return {
    issueKey,
    decisions: [...own].sort((a, b) => b.decidedAt.localeCompare(a.decidedAt)),
    related: findRelatedDecisions(others, text).map((match) => match.decision),
  };
};
