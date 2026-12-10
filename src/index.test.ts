import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Decision } from './core/types';

type Handler = (request: { payload?: unknown; context?: unknown }) => Promise<unknown>;

const mocks = vi.hoisted(() => ({
  visibleProjectKeys: vi.fn(),
  fetchComments: vi.fn(),
  fetchIssueText: vi.fn(),
  fetchCommentText: vi.fn(),
  addComment: vi.fn(),
  saveDecision: vi.fn(),
  deleteDecision: vi.fn(),
  decisionsForIssue: vi.fn(),
  decisionsForProject: vi.fn(),
  allDecisions: vi.fn(),
  handlers: new Map<string, Handler>(),
}));

vi.mock('./jira', () => ({
  visibleProjectKeys: mocks.visibleProjectKeys,
  fetchComments: mocks.fetchComments,
  fetchIssueText: mocks.fetchIssueText,
  fetchCommentText: mocks.fetchCommentText,
  addComment: mocks.addComment,
}));

vi.mock('./storage', () => ({
  saveDecision: mocks.saveDecision,
  deleteDecision: mocks.deleteDecision,
  decisionsForIssue: mocks.decisionsForIssue,
  decisionsForProject: mocks.decisionsForProject,
  allDecisions: mocks.allDecisions,
}));

vi.mock('@forge/resolver', () => ({
  default: class {
    define(key: string, handler: Handler) {
      mocks.handlers.set(key, handler);
    }
    getDefinitions() {
      return Object.fromEntries(mocks.handlers);
    }
  },
}));

import { checkConflicts, findDecisions, onComment, onCommentDeleted, panelResolver, recordDecision } from './index';

const decision = (issueKey: string, id: string, statement: string, rationale: string | null = null): Decision => ({
  id,
  projectKey: issueKey.split('-')[0],
  issueKey,
  commentId: id.startsWith('c') ? id.slice(1) : null,
  statement,
  rationale,
  authorAccountId: null,
  decidedAt: '2026-11-01T10:00:00.000Z',
  source: 'comment',
});

const DEV_POSTGRES = decision('DEV-1', 'c10', 'Use Postgres for billing', 'we need joins');
const SEC_POSTGRES = decision('SEC-4', 'c20', 'Keep Postgres audit tables encrypted', 'compliance');
const LEDGER = [DEV_POSTGRES, SEC_POSTGRES];

const NO_ACCESS = "Couldn't confirm which Jira projects you can see, so nothing is shown. Try again in Jira.";

let errorLog: ReturnType<typeof vi.spyOn>;
let infoLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  Object.values(mocks).forEach((mock) => typeof mock === 'function' && 'mockReset' in mock && mock.mockReset());
  mocks.allDecisions.mockResolvedValue(LEDGER);
  mocks.decisionsForProject.mockImplementation(async (projectKey: string) =>
    LEDGER.filter((d) => d.projectKey === projectKey),
  );
  mocks.decisionsForIssue.mockImplementation(async (issueKey: string) => LEDGER.filter((d) => d.issueKey === issueKey));
  mocks.visibleProjectKeys.mockResolvedValue(new Set(['DEV']));
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  infoLog = vi.spyOn(console, 'info').mockImplementation(() => undefined);
});

afterEach(() => {
  errorLog.mockRestore();
  infoLog.mockRestore();
});

describe('findDecisions (Rovo action / MCP tool)', () => {
  it('only returns decisions from projects the caller can browse', async () => {
    // Act
    const answer = await findDecisions({ question: 'postgres' });

    // Assert
    expect(answer.found).toBe(1);
    expect(answer.decisions[0]).toContain('DEV-1');
    expect(answer.decisions.join(' ')).not.toContain('SEC-4');
  });

  it('returns everything that matches when the caller can see every project', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockResolvedValue(new Set(['DEV', 'SEC']));

    // Act
    const answer = await findDecisions({ question: 'postgres' });

    // Assert
    expect(answer.found).toBe(2);
  });

  it('hides a project the caller asks for by name but cannot browse', async () => {
    // Act
    const answer = await findDecisions({ question: 'postgres', projectKey: 'SEC' });

    // Assert
    expect(answer.found).toBe(0);
    expect(answer.note).toBe('The ledger has no decisions for this scope yet.');
    expect(mocks.decisionsForProject).toHaveBeenCalledWith('SEC');
  });

  it('shows nothing and does not read the ledger when the project check fails (fail closed)', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockRejectedValue(new Error('Reading your projects failed with 401: nope'));

    // Act
    const answer = await findDecisions({ question: 'postgres' });

    // Assert
    expect(answer).toEqual({ found: 0, decisions: [], note: NO_ACCESS });
    expect(mocks.allDecisions).not.toHaveBeenCalled();
    expect(mocks.decisionsForProject).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledWith(
      '[decision-ledger] find-decisions access:',
      'Reading your projects failed with 401: nope',
    );
  });

  it('takes the project from the Rovo context passed as second argument', async () => {
    // Act
    await findDecisions({ question: 'postgres' }, { jira: { projectKey: 'DEV' } });

    // Assert
    expect(mocks.decisionsForProject).toHaveBeenCalledWith('DEV');
    expect(mocks.allDecisions).not.toHaveBeenCalled();
  });

  it('accepts the older shape with the context nested in the payload', async () => {
    // Act
    await findDecisions({ question: 'postgres', context: { jira: { issueKey: 'DEV-7' } } });

    // Assert
    expect(mocks.decisionsForProject).toHaveBeenCalledWith('DEV');
  });

  it('prefers an explicit project key over the context', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockResolvedValue(new Set(['DEV', 'SEC']));

    // Act
    await findDecisions({ question: 'postgres', projectKey: 'SEC' }, { jira: { projectKey: 'DEV' } });

    // Assert
    expect(mocks.decisionsForProject).toHaveBeenCalledWith('SEC');
  });

  it('returns a friendly note when the ledger cannot be read', async () => {
    // Arrange
    mocks.allDecisions.mockRejectedValue(new Error('kvs down'));

    // Act
    const answer = await findDecisions({ question: 'postgres' });

    // Assert
    expect(answer).toEqual({
      found: 0,
      decisions: [],
      note: 'The ledger could not be read right now. Tell the user to try again.',
    });
  });
});

describe('checkConflicts (Rovo action / MCP tool)', () => {
  it('only flags earlier decisions from visible projects', async () => {
    // Arrange
    const proposal = 'Move billing and audit tables off Postgres to DynamoDB';

    // Act
    const result = await checkConflicts({ proposal });

    // Assert
    expect(result.related).toHaveLength(1);
    expect(result.related[0]).toContain('DEV-1');
  });

  it('sees the hidden project once the caller gains access', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockResolvedValue(new Set(['DEV', 'SEC']));

    // Act
    const result = await checkConflicts({ proposal: 'Drop encrypted Postgres audit tables' });

    // Assert
    expect(result.related.join(' ')).toContain('SEC-4');
  });

  it('fails closed when the project check throws', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockRejectedValue('network');

    // Act
    const result = await checkConflicts({ proposal: 'billing postgres' });

    // Assert
    expect(result).toEqual({ related: [], note: NO_ACCESS });
    expect(mocks.allDecisions).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledWith('[decision-ledger] check-conflicts access:', 'network');
  });

  it('returns a friendly note when the ledger cannot be read', async () => {
    // Arrange
    mocks.allDecisions.mockRejectedValue(new Error('kvs down'));

    // Act
    const result = await checkConflicts({ proposal: 'billing postgres' });

    // Assert
    expect(result.related).toEqual([]);
    expect(result.note).toBe('The ledger could not be read right now. Tell the user to try again.');
  });
});

describe('recordDecision (Rovo action / MCP tool)', () => {
  const statement = 'Use Redis for session caching';

  it('saves to a visible project and credits the Rovo principal', async () => {
    // Act
    const result = await recordDecision(
      { issueKey: 'DEV-9', statement },
      { principal: { accountId: 'ana' }, accountId: 'other' },
    );

    // Assert
    expect(result.ok).toBe(true);
    expect(mocks.saveDecision).toHaveBeenCalledWith(
      expect.objectContaining({ issueKey: 'DEV-9', authorAccountId: 'ana', source: 'manual' }),
    );
    expect(mocks.addComment).toHaveBeenCalledWith('DEV-9', expect.stringContaining(statement));
  });

  it('falls back to the context account id when there is no principal', async () => {
    // Act
    await recordDecision({ issueKey: 'DEV-9', statement }, { accountId: 'ben' });

    // Assert
    expect(mocks.saveDecision).toHaveBeenCalledWith(expect.objectContaining({ authorAccountId: 'ben' }));
  });

  it('records no author when the context has none', async () => {
    // Act
    await recordDecision({ issueKey: 'DEV-9', statement });

    // Assert
    expect(mocks.saveDecision).toHaveBeenCalledWith(expect.objectContaining({ authorAccountId: null }));
  });

  it('uses the issue from the Rovo context when the payload has none', async () => {
    // Act
    const result = await recordDecision({ statement }, { jira: { issueKey: 'DEV-3' } });

    // Assert
    expect(result.ok).toBe(true);
    expect(mocks.saveDecision).toHaveBeenCalledWith(expect.objectContaining({ issueKey: 'DEV-3' }));
  });

  it('refuses to write into a project the caller cannot browse', async () => {
    // Act
    const result = await recordDecision({ issueKey: 'SEC-4', statement });

    // Assert
    expect(result).toEqual({ ok: false, error: "You don't have access to project SEC." });
    expect(mocks.saveDecision).not.toHaveBeenCalled();
    expect(mocks.addComment).not.toHaveBeenCalled();
  });

  it('writes nothing when the project check fails', async () => {
    // Arrange
    mocks.visibleProjectKeys.mockRejectedValue(new Error('timeout'));

    // Act
    const result = await recordDecision({ issueKey: 'DEV-9', statement });

    // Assert
    expect(result).toEqual({ ok: false, error: NO_ACCESS });
    expect(mocks.saveDecision).not.toHaveBeenCalled();
  });

  it('reports a failed save without throwing', async () => {
    // Arrange
    mocks.saveDecision.mockRejectedValue(new Error('kvs down'));

    // Act
    const result = await recordDecision({ issueKey: 'DEV-9', statement });

    // Assert
    expect(result).toEqual({ ok: false, error: 'Saving failed. Nothing was recorded.' });
    expect(errorLog).toHaveBeenCalledWith('[decision-ledger] log-decision:', 'kvs down');
  });
});

describe('Jira comment triggers', () => {
  it('stores a decision from a new comment and logs the outcome', async () => {
    // Act
    await onComment({ issue: { key: 'DEV-5' }, comment: { id: '77', body: 'Decision: ship on Fridays because QA is free' } });

    // Assert
    expect(mocks.saveDecision).toHaveBeenCalledWith(expect.objectContaining({ id: 'c77', issueKey: 'DEV-5' }));
    expect(infoLog).toHaveBeenCalledWith('[decision-ledger] comment 77 on DEV-5: stored');
  });

  it('logs placeholders for an event without issue or comment', async () => {
    // Act
    await onComment({});

    // Assert
    expect(infoLog).toHaveBeenCalledWith('[decision-ledger] comment ? on ?: ignored');
  });

  it('swallows and logs errors so Jira does not retry forever', async () => {
    // Arrange
    mocks.saveDecision.mockRejectedValue(new Error('kvs down'));

    // Act
    const run = onComment({ issue: { key: 'DEV-5' }, comment: { id: '77', body: 'Decision: ship on Fridays always' } });

    // Assert
    await expect(run).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledWith('[decision-ledger] comment trigger:', 'kvs down');
  });

  it('removes the decision when its comment is deleted', async () => {
    // Act
    await onCommentDeleted({ issue: { key: 'DEV-1' }, comment: { id: '10' } });

    // Assert
    expect(mocks.deleteDecision).toHaveBeenCalledWith({ issueKey: 'DEV-1', id: 'c10' });
    expect(infoLog).toHaveBeenCalledWith('[decision-ledger] deleted comment 10 on DEV-1: removed');
  });

  it('logs placeholders for a delete event without ids', async () => {
    // Act
    await onCommentDeleted({});

    // Assert
    expect(infoLog).toHaveBeenCalledWith('[decision-ledger] deleted comment ? on ?: ignored');
  });

  it('swallows errors from the delete trigger', async () => {
    // Arrange
    mocks.decisionsForIssue.mockRejectedValue(new Error('kvs down'));

    // Act
    const run = onCommentDeleted({ issue: { key: 'DEV-1' }, comment: { id: '10' } });

    // Assert
    await expect(run).resolves.toBeUndefined();
    expect(errorLog).toHaveBeenCalledWith('[decision-ledger] comment deleted trigger:', 'kvs down');
  });
});

describe('issue panel resolver', () => {
  const panel = (key = 'DEV-1') => ({ accountId: 'ana', extension: { issue: { key } } });
  const handler = (name: string): Handler => {
    const found = (panelResolver as unknown as Record<string, Handler>)[name];
    if (!found) throw new Error(`no resolver ${name}`);
    return found;
  };

  beforeEach(() => {
    mocks.fetchIssueText.mockResolvedValue('');
  });

  it('exposes getView, scan, log and remove', () => {
    expect(Object.keys(panelResolver).sort()).toEqual(['getView', 'log', 'remove', 'scan']);
  });

  it('getView returns the decisions of the current issue', async () => {
    // Act
    const view = (await handler('getView')({ context: panel() })) as { issueKey: string; decisions: Decision[] };

    // Assert
    expect(view.issueKey).toBe('DEV-1');
    expect(view.decisions).toEqual([DEV_POSTGRES]);
  });

  it('refuses to run outside a Jira issue', async () => {
    // Act
    const result = handler('getView')({ context: {} });

    // Assert
    await expect(result).rejects.toThrow('This panel only works inside a Jira issue.');
  });

  it('scan stores decisions found in the comments and returns a fresh view', async () => {
    // Arrange
    mocks.fetchComments.mockResolvedValue([
      { id: '31', text: 'We decided to drop IE11 support.', authorAccountId: 'ana', created: '2026-11-02T09:00:00.000Z' },
      { id: '32', text: 'LGTM', authorAccountId: 'ben', created: '2026-11-02T09:05:00.000Z' },
    ]);

    // Act
    const result = (await handler('scan')({ context: panel() })) as { scanned: number; stored: number; view: unknown };

    // Assert
    expect(result.scanned).toBe(2);
    expect(result.stored).toBe(1);
    expect(result.view).toEqual(expect.objectContaining({ issueKey: 'DEV-1' }));
    expect(mocks.saveDecision).toHaveBeenCalledWith(expect.objectContaining({ id: 'c31' }));
  });

  it('log saves a manual decision for the panel user without a project check', async () => {
    // Act
    const result = (await handler('log')({
      payload: { statement: 'Use Redis for session caching', rationale: 'fast' },
      context: panel('DEV-2'),
    })) as { result: { ok: boolean } };

    // Assert
    expect(result.result.ok).toBe(true);
    expect(mocks.visibleProjectKeys).not.toHaveBeenCalled();
    expect(mocks.saveDecision).toHaveBeenCalledWith(
      expect.objectContaining({ issueKey: 'DEV-2', authorAccountId: 'ana', rationale: 'fast' }),
    );
  });

  it('log handles a missing payload and account id', async () => {
    // Act
    const result = (await handler('log')({ context: { extension: { issue: { key: 'DEV-2' } } } })) as {
      result: { ok: boolean; error?: string };
    };

    // Assert
    expect(result.result).toEqual({ ok: false, error: 'Describe the decision in at least a short sentence.' });
  });

  it('remove deletes a decision with a valid id', async () => {
    // Act
    await handler('remove')({ payload: { id: 'c10' }, context: panel() });

    // Assert
    expect(mocks.deleteDecision).toHaveBeenCalledWith({ issueKey: 'DEV-1', id: 'c10' });
  });

  it.each([[undefined], [{}], [{ id: 42 }], [{ id: 'x10' }], [{ id: 'c10:other' }]])(
    'remove rejects an invalid id payload %j',
    async (payload) => {
      // Act
      const result = handler('remove')({ payload, context: panel() });

      // Assert
      await expect(result).rejects.toThrow('Unknown decision.');
      expect(mocks.deleteDecision).not.toHaveBeenCalled();
    },
  );
});
