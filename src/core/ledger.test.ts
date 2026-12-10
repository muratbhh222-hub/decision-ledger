import { beforeEach, describe, expect, it } from 'vitest';
import { adfToText } from './adf';
import {
  answerQuestion,
  checkProposal,
  handleCommentDeleted,
  handleCommentEvent,
  issueView,
  logDecision,
  scanIssue,
  type LedgerPort,
} from './ledger';
import { projectKeyOf, storageKey } from './records';
import type { Decision } from './types';

type Fake = LedgerPort & { store: Map<string, Decision>; posted: string[] };

const fakePort = (comments: Array<{ id: string; text: string }> = [], issueText = ''): Fake => {
  const store = new Map<string, Decision>();
  const posted: string[] = [];
  const values = () => [...store.values()];
  return {
    store,
    posted,
    save: async (decision) => void store.set(storageKey(decision), decision),
    remove: async ({ issueKey, id }) =>
      void [...store.entries()].forEach(([key, d]) => d.issueKey === issueKey && d.id === id && store.delete(key)),
    forIssue: async (issueKey) => values().filter((d) => d.issueKey === issueKey),
    forProject: async (projectKey) => values().filter((d) => d.projectKey === projectKey),
    all: async () => values(),
    comments: async () => comments.map((c) => ({ ...c, authorAccountId: 'u1', created: '2026-11-02T09:00:00.000Z' })),
    issueText: async () => issueText,
    commentText: async (_issueKey, commentId) => comments.find((c) => c.id === commentId)?.text ?? '',
    comment: async (issueKey, text) => void posted.push(`${issueKey}: ${text}`),
  };
};

const commentEvent = (body: unknown, extra: Record<string, unknown> = {}) => ({
  issue: { key: 'DEV-3' },
  comment: { id: '501', body, created: '2026-11-03T08:00:00.000Z', author: { accountId: 'ana' } },
  ...extra,
});

const adf = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

describe('handleCommentEvent', () => {
  let port: Fake;
  beforeEach(() => {
    port = fakePort();
  });

  it('stores a decision from an ADF comment', async () => {
    const outcome = await handleCommentEvent(port, commentEvent(adf('Decision: use Postgres because billing needs joins.')), adfToText);
    expect(outcome).toBe('stored');
    expect([...port.store.values()][0]).toMatchObject({ issueKey: 'DEV-3', commentId: '501', authorAccountId: 'ana' });
  });

  it('ignores ordinary comments and its own comments', async () => {
    expect(await handleCommentEvent(port, commentEvent(adf('LGTM')), adfToText)).toBe('ignored');
    expect(await handleCommentEvent(port, commentEvent(adf('Decision: ship it now'), { selfGenerated: true }), adfToText)).toBe('ignored');
    expect(port.store.size).toBe(0);
  });

  it('loads the comment from Jira when the event carries no body', async () => {
    const withComment = fakePort([{ id: '501', text: 'We decided to drop IE11 support because usage is under 0.1%.' }]);
    const outcome = await handleCommentEvent(withComment, commentEvent(undefined), adfToText);
    expect(outcome).toBe('stored');
    expect([...withComment.store.values()][0].rationale).toBe('usage is under 0.1%.');
  });

  it('removes the entry when an edit takes the decision back', async () => {
    await handleCommentEvent(port, commentEvent(adf('Decision: use Postgres for billing.')), adfToText);
    expect(await handleCommentEvent(port, commentEvent(adf('Actually, not decided yet.')), adfToText)).toBe('removed');
    expect(port.store.size).toBe(0);
  });
});

describe('questions and proposals', () => {
  it('answers a why-question with the stored reason', async () => {
    const port = fakePort();
    await handleCommentEvent(port, commentEvent('Decision: use Postgres instead of MongoDB because billing needs joins.'), adfToText);
    const answer = await answerQuestion(port, { question: 'Why Postgres?', projectKey: 'dev' });
    expect(answer.found).toBe(1);
    expect(answer.decisions[0]).toContain('billing needs joins');
    expect(answer.decisions[0]).toContain('DEV-3');
  });

  it('says plainly when nothing matches', async () => {
    const answer = await answerQuestion(fakePort(), { question: 'Why Kafka?' });
    expect(answer.found).toBe(0);
    expect(answer.note).toMatch(/no decisions/i);
  });

  it('flags a proposal that touches an earlier decision', async () => {
    const port = fakePort();
    await handleCommentEvent(port, commentEvent('Decision: use Postgres instead of MongoDB because billing needs joins.'), adfToText);
    const check = await checkProposal(port, { proposal: 'Move billing data to MongoDB', issueKey: 'DEV-9' });
    expect(check.related).toHaveLength(1);
  });
});

describe('logDecision', () => {
  it('stores a manual decision and leaves an audit comment', async () => {
    const port = fakePort();
    const result = await logDecision(
      port,
      { issueKey: 'dev-4', statement: 'Freeze the API until launch', rationale: 'partners are integrating' },
      new Date('2026-12-01T12:00:00Z'),
    );
    expect(result).toEqual({ ok: true, decision: 'Freeze the API until launch. Why: partners are integrating. (DEV-4, 2026-12-01)' });
    expect(port.posted[0]).toMatch(/^DEV-4: 📌 Logged to Decision Ledger/);
  });

  it('rejects bad input without storing anything', async () => {
    const port = fakePort();
    expect(await logDecision(port, { issueKey: 'nope', statement: 'Freeze the API' }, new Date())).toMatchObject({ ok: false });
    expect(await logDecision(port, { issueKey: 'DEV-4', statement: 'ok' }, new Date())).toMatchObject({ ok: false });
    expect(port.store.size).toBe(0);
  });
});

describe('scanIssue and issueView', () => {
  it('backfills decisions from existing comments', async () => {
    const port = fakePort([
      { id: '1', text: 'Looks good' },
      { id: '2', text: "Let's go with Stripe. Reason: PayPal has no instalments." },
    ]);
    expect(await scanIssue(port, 'DEV-5')).toEqual({ scanned: 2, stored: 1 });
    expect([...port.store.values()][0].rationale).toBe('PayPal has no instalments.');
  });

  it('shows own decisions and related ones from other issues', async () => {
    const port = fakePort([], 'Switch payments to PayPal instalments');
    await scanIssue(
      { ...port, comments: async () => [{ id: '2', text: "Let's go with Stripe. Reason: PayPal has no instalments.", authorAccountId: null, created: '2026-11-01T00:00:00Z' }] },
      'DEV-5',
    );
    const view = await issueView(port, 'DEV-8');
    expect(view.decisions).toEqual([]);
    expect(view.related.map((d) => d.issueKey)).toEqual(['DEV-5']);
    expect(projectKeyOf(view.issueKey)).toBe('DEV');
  });
});

describe('handleCommentDeleted', () => {
  it('removes the decision a deleted comment had recorded', async () => {
    const port = fakePort();
    await handleCommentEvent(port, commentEvent(adf('Decision: use Postgres because billing needs joins.')), adfToText);
    expect(await handleCommentDeleted(port, { issue: { key: 'DEV-3' }, comment: { id: '501' } })).toBe('removed');
    expect(port.store.size).toBe(0);
  });

  it('ignores deleted comments that never held a decision', async () => {
    const port = fakePort();
    expect(await handleCommentDeleted(port, { issue: { key: 'DEV-3' }, comment: { id: '999' } })).toBe('ignored');
  });
});

describe('project access', () => {
  const onlyDev = (projectKey: string) => projectKey === 'DEV';

  const portWithTwoProjects = async (): Promise<Fake> => {
    const port = fakePort();
    await logDecision(port, { issueKey: 'DEV-1', statement: 'Use Postgres for billing', rationale: 'joins' }, new Date('2026-11-01T00:00:00Z'));
    await logDecision(port, { issueKey: 'HR-7', statement: 'Use Postgres for salaries', rationale: 'payroll audit' }, new Date('2026-11-02T00:00:00Z'));
    return port;
  };

  it('answers only from projects the user can see', async () => {
    const port = await portWithTwoProjects();
    const answer = await answerQuestion(port, { question: 'Why Postgres?' }, onlyDev);
    expect(answer.found).toBe(1);
    expect(answer.decisions[0]).toContain('DEV-1');
    expect(answer.decisions.join(' ')).not.toContain('HR-7');
  });

  it('checks proposals only against visible projects', async () => {
    const port = await portWithTwoProjects();
    const check = await checkProposal(port, { proposal: 'Move salaries away from Postgres' }, () => false);
    expect(check.related).toEqual([]);
  });

  it('refuses to log a decision in a project the user cannot see', async () => {
    const port = fakePort();
    const result = await logDecision(port, { issueKey: 'HR-7', statement: 'Freeze salaries until audit' }, new Date(), onlyDev);
    expect(result).toMatchObject({ ok: false });
    expect(port.store.size).toBe(0);
    expect(port.posted).toEqual([]);
  });
});
