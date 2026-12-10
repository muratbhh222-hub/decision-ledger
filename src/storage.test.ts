import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Decision } from './core/types';

type Page = { results: Array<{ key: string; value: unknown }>; nextCursor?: string };

const { kvs, queries } = vi.hoisted(() => {
  const queries: Array<{ prefix?: string; limit?: number; cursor?: string }> = [];
  const pages: Page[] = [];
  const makeQuery = (state: { prefix?: string; limit?: number; cursor?: string }) => ({
    where: (_field: string, condition: { prefix: string }) => makeQuery({ ...state, prefix: condition.prefix }),
    limit: (limit: number) => makeQuery({ ...state, limit }),
    cursor: (cursor: string) => makeQuery({ ...state, cursor }),
    getMany: async () => {
      queries.push(state);
      return pages.shift() ?? { results: [] };
    },
  });
  return {
    queries,
    kvs: {
      pages,
      set: vi.fn(async () => undefined),
      delete: vi.fn(async () => undefined),
      query: () => makeQuery({}),
    },
  };
});

vi.mock('@forge/kvs', () => ({
  kvs,
  WhereConditions: { beginsWith: (prefix: string) => ({ prefix }) },
}));

import { allDecisions, decisionsForIssue, decisionsForProject, deleteDecision, saveDecision } from './storage';

const decision = (issueKey: string, id: string): Decision => ({
  id,
  projectKey: issueKey.split('-')[0],
  issueKey,
  commentId: null,
  statement: `Statement ${id}`,
  rationale: null,
  authorAccountId: null,
  decidedAt: '2026-11-01T10:00:00.000Z',
  source: 'manual',
});

const entry = (value: unknown) => ({ key: 'k', value });

beforeEach(() => {
  kvs.pages.length = 0;
  queries.length = 0;
  kvs.set.mockClear();
  kvs.delete.mockClear();
});

describe('saveDecision / deleteDecision', () => {
  it('stores a decision under its issue-scoped key', async () => {
    // Arrange
    const saved = decision('DEV-12', 'm1');

    // Act
    await saveDecision(saved);

    // Assert
    expect(kvs.set).toHaveBeenCalledWith('decision:DEV:DEV-12:m1', saved);
  });

  it('deletes by issue key and id', async () => {
    // Act
    await deleteDecision({ issueKey: 'DEV-12', id: 'c55' });

    // Assert
    expect(kvs.delete).toHaveBeenCalledWith('decision:DEV:DEV-12:c55');
  });
});

describe('listing decisions', () => {
  it('queries the issue prefix with a trailing colon so DEV-1 does not match DEV-12', async () => {
    // Arrange
    kvs.pages.push({ results: [entry(decision('DEV-1', 'a'))] });

    // Act
    const found = await decisionsForIssue('DEV-1');

    // Assert
    expect(found.map((d) => d.id)).toEqual(['a']);
    expect(queries[0]).toEqual({ prefix: 'decision:DEV:DEV-1:', limit: 100 });
  });

  it('queries by project and across the whole ledger', async () => {
    // Act
    await decisionsForProject('OPS');
    await allDecisions();

    // Assert
    expect(queries.map((query) => query.prefix)).toEqual(['decision:OPS:', 'decision:']);
  });

  it('follows the cursor across pages', async () => {
    // Arrange
    kvs.pages.push(
      { results: [entry(decision('DEV-1', 'a'))], nextCursor: 'next-1' },
      { results: [entry(decision('DEV-2', 'b'))], nextCursor: 'next-2' },
      { results: [entry(decision('DEV-3', 'c'))] },
    );

    // Act
    const found = await decisionsForProject('DEV');

    // Assert
    expect(found.map((d) => d.id)).toEqual(['a', 'b', 'c']);
    expect(queries.map((query) => query.cursor)).toEqual([undefined, 'next-1', 'next-2']);
  });

  it('stops after 20 pages even if the store keeps returning a cursor', async () => {
    // Arrange
    for (let page = 0; page < 25; page += 1) {
      kvs.pages.push({ results: [entry(decision('DEV-1', `p${page}`))], nextCursor: `c${page}` });
    }

    // Act
    const found = await allDecisions();

    // Assert
    expect(queries).toHaveLength(20);
    expect(found).toHaveLength(20);
  });

  it('drops stored values that are not decisions', async () => {
    // Arrange
    kvs.pages.push({
      results: [entry(null), entry('text'), entry({ statement: 'no issue key' }), entry(decision('DEV-1', 'ok'))],
    });

    // Act
    const found = await allDecisions();

    // Assert
    expect(found.map((d) => d.id)).toEqual(['ok']);
  });
});
