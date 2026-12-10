import Resolver from '@forge/resolver';
import { adfToText } from './core/adf';
import {
  answerQuestion,
  checkProposal,
  handleCommentDeleted,
  handleCommentEvent,
  issueView,
  logDecision,
  scanIssue,
  type CommentDeletedEvent,
  type CommentEvent,
  type LedgerPort,
  type ProjectAccess,
} from './core/ledger';
import { addComment, fetchComments, fetchCommentText, fetchIssueText, visibleProjectKeys } from './jira';
import { allDecisions, decisionsForIssue, decisionsForProject, deleteDecision, saveDecision } from './storage';

const port: LedgerPort = {
  save: saveDecision,
  remove: deleteDecision,
  forIssue: decisionsForIssue,
  forProject: decisionsForProject,
  all: allDecisions,
  comments: fetchComments,
  issueText: fetchIssueText,
  commentText: fetchCommentText,
  comment: addComment,
};

type RovoContext = {
  readonly principal?: { readonly accountId?: string };
  readonly accountId?: string;
  readonly jira?: { readonly issueKey?: string; readonly projectKey?: string };
};
type RovoPayload = Record<string, unknown> & { readonly context?: RovoContext };

/** Rovo passes context as the second argument; older samples nest it in the payload. Accept both. */
const rovoContext = (payload: RovoPayload, context?: RovoContext): RovoContext => context ?? payload.context ?? {};

const withScope = (payload: RovoPayload, context?: RovoContext) => {
  const ctx = rovoContext(payload, context);
  return {
    ...payload,
    issueKey: payload.issueKey || ctx.jira?.issueKey,
    projectKey: payload.projectKey || ctx.jira?.projectKey,
  };
};

const logError = (where: string, error: unknown): void => {
  console.error(`[decision-ledger] ${where}:`, error instanceof Error ? error.message : error);
};

/* ---------- Jira trigger ---------- */

export const onComment = async (event: CommentEvent): Promise<void> => {
  try {
    const outcome = await handleCommentEvent(port, event, adfToText);
    console.info(`[decision-ledger] comment ${event.comment?.id ?? '?'} on ${event.issue?.key ?? '?'}: ${outcome}`);
  } catch (error) {
    logError('comment trigger', error);
  }
};

export const onCommentDeleted = async (event: CommentDeletedEvent): Promise<void> => {
  try {
    const outcome = await handleCommentDeleted(port, event);
    console.info(`[decision-ledger] deleted comment ${event.comment?.id ?? '?'} on ${event.issue?.key ?? '?'}: ${outcome}`);
  } catch (error) {
    logError('comment deleted trigger', error);
  }
};

/* ---------- Rovo actions (also exposed as MCP tools) ---------- */

const NO_ACCESS_NOTE = "Couldn't confirm which Jira projects you can see, so nothing is shown. Try again in Jira.";

/** Projects the caller may browse, checked as that user. Throws when Jira can't tell us: callers fail closed. */
const callerAccess = async (): Promise<ProjectAccess> => {
  const keys = await visibleProjectKeys();
  return (projectKey) => keys.has(projectKey);
};

export const findDecisions = async (payload: RovoPayload, context?: RovoContext) => {
  let canSee: ProjectAccess;
  try {
    canSee = await callerAccess();
  } catch (error) {
    logError('find-decisions access', error);
    return { found: 0, decisions: [], note: NO_ACCESS_NOTE };
  }
  try {
    return await answerQuestion(port, withScope(payload, context), canSee);
  } catch (error) {
    logError('find-decisions', error);
    return { found: 0, decisions: [], note: 'The ledger could not be read right now. Tell the user to try again.' };
  }
};

export const checkConflicts = async (payload: RovoPayload, context?: RovoContext) => {
  let canSee: ProjectAccess;
  try {
    canSee = await callerAccess();
  } catch (error) {
    logError('check-conflicts access', error);
    return { related: [], note: NO_ACCESS_NOTE };
  }
  try {
    return await checkProposal(port, withScope(payload, context), canSee);
  } catch (error) {
    logError('check-conflicts', error);
    return { related: [], note: 'The ledger could not be read right now. Tell the user to try again.' };
  }
};

export const recordDecision = async (payload: RovoPayload, context?: RovoContext) => {
  const ctx = rovoContext(payload, context);
  let canSee: ProjectAccess;
  try {
    canSee = await callerAccess();
  } catch (error) {
    logError('log-decision access', error);
    return { ok: false, error: NO_ACCESS_NOTE };
  }
  try {
    return await logDecision(
      port,
      { ...withScope(payload, context), accountId: ctx.principal?.accountId ?? ctx.accountId ?? null },
      new Date(),
      canSee,
    );
  } catch (error) {
    logError('log-decision', error);
    return { ok: false, error: 'Saving failed. Nothing was recorded.' };
  }
};

/* ---------- Issue panel resolver ---------- */

type PanelContext = { readonly accountId?: string; readonly extension?: { readonly issue?: { readonly key?: string } } };

const panelIssueKey = (context: PanelContext): string => {
  const key = context.extension?.issue?.key;
  if (!key) throw new Error('This panel only works inside a Jira issue.');
  return key;
};

const resolver = new Resolver();

resolver.define('getView', async ({ context }) => issueView(port, panelIssueKey(context as PanelContext)));

resolver.define('scan', async ({ context }) => {
  const issueKey = panelIssueKey(context as PanelContext);
  const result = await scanIssue(port, issueKey);
  return { ...result, view: await issueView(port, issueKey) };
});

resolver.define('log', async ({ payload, context }) => {
  const ctx = context as PanelContext;
  const input = (payload ?? {}) as { statement?: unknown; rationale?: unknown };
  const issueKey = panelIssueKey(ctx);
  const result = await logDecision(port, { ...input, issueKey, accountId: ctx.accountId ?? null }, new Date());
  return { result, view: await issueView(port, issueKey) };
});

resolver.define('remove', async ({ payload, context }) => {
  const issueKey = panelIssueKey(context as PanelContext);
  const id = (payload as { id?: unknown } | undefined)?.id;
  if (typeof id !== 'string' || !/^[cm][a-z0-9]+$/i.test(id)) throw new Error('Unknown decision.');
  await deleteDecision({ issueKey, id });
  return issueView(port, issueKey);
});

export const panelResolver = resolver.getDefinitions();
