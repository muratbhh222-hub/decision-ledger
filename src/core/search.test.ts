import { describe, expect, it } from 'vitest';
import { findRelatedDecisions, searchDecisions, tokenize } from './search';
import type { Decision } from './types';

const decision = (overrides: Partial<Decision>): Decision => ({
  id: 'c1',
  projectKey: 'DEV',
  issueKey: 'DEV-1',
  commentId: '1',
  statement: 'use Postgres instead of MongoDB',
  rationale: 'we need joins for billing',
  authorAccountId: null,
  decidedAt: '2026-11-01T10:00:00.000Z',
  source: 'comment',
  ...overrides,
});

const postgres = decision({});
const releases = decision({
  id: 'c2',
  issueKey: 'DEV-7',
  statement: 'ship weekly releases on Tuesday',
  rationale: 'support cannot handle daily changes',
  decidedAt: '2026-11-20T10:00:00.000Z',
});
const ie11 = decision({
  id: 'c3',
  issueKey: 'DEV-9',
  statement: 'drop IE11 support',
  rationale: null,
  decidedAt: '2026-12-01T10:00:00.000Z',
});
const all = [postgres, releases, ie11];

describe('tokenize', () => {
  it('drops stopwords, short words and duplicates', () => {
    expect(tokenize('Why did we decide to use Postgres? Postgres!')).toEqual(['postgres']);
  });
});

describe('searchDecisions', () => {
  it('finds the decision that answers a why-question', () => {
    const [best] = searchDecisions(all, 'Why are we on Postgres and not MongoDB?');
    expect(best.decision.id).toBe('c1');
    expect(best.matchedTerms).toEqual(['postgres', 'mongodb']);
  });

  it('matches on the rationale too', () => {
    expect(searchDecisions(all, 'billing joins')[0].decision.id).toBe('c1');
  });

  it('returns newest decisions when the query has no content words', () => {
    expect(searchDecisions(all, 'why?').map((s) => s.decision.id)).toEqual(['c3', 'c2', 'c1']);
  });

  it('returns nothing when no decision matches', () => {
    expect(searchDecisions(all, 'kubernetes autoscaling')).toEqual([]);
  });
});

describe('findRelatedDecisions', () => {
  it('flags a proposal that touches an earlier decision', () => {
    const related = findRelatedDecisions(all, 'Proposal: move billing to MongoDB for flexibility');
    expect(related.map((s) => s.decision.id)).toEqual(['c1']);
  });

  it('needs two shared words, so one common word is not enough', () => {
    expect(findRelatedDecisions(all, 'Update the support page')).toEqual([]);
  });
});
