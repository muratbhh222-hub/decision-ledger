import { describe, expect, it } from 'vitest';
import { detectDecision } from './detect';

describe('detectDecision', () => {
  it('finds an explicit "Decision:" line with inline reason', () => {
    expect(detectDecision('Decision: use Postgres instead of MongoDB because we need joins for billing.')).toEqual({
      statement: 'use Postgres instead of MongoDB',
      rationale: 'we need joins for billing.',
    });
  });

  it('finds "we decided" inside a longer comment', () => {
    const result = detectDecision('Thanks for the review. We decided to drop IE11 support. Tests are green now.');
    expect(result?.statement).toBe('We decided to drop IE11 support.');
    expect(result?.rationale).toBeNull();
  });

  it('takes the reason from the following "Reason:" sentence', () => {
    const result = detectDecision("Let's go with weekly releases.\nReason: support can't handle daily changes.");
    expect(result).toEqual({
      statement: "Let's go with weekly releases.",
      rationale: "support can't handle daily changes.",
    });
  });

  it('understands German decisions', () => {
    expect(detectDecision('Wir haben entschieden, Stripe zu nehmen, weil PayPal keine Teilzahlung kann.')).toEqual({
      statement: 'Wir haben entschieden, Stripe zu nehmen',
      rationale: 'PayPal keine Teilzahlung kann.',
    });
  });

  it('ignores questions', () => {
    expect(detectDecision('Have we decided on the database yet?')).toBeNull();
  });

  it('ignores negated decisions', () => {
    expect(detectDecision("We haven't decided on the vendor.")).toBeNull();
    expect(detectDecision('Das ist noch nicht entschieden.')).toBeNull();
  });

  it('ignores ordinary comments', () => {
    expect(detectDecision('Pushed a fix for the flaky test, please re-run CI.')).toBeNull();
    expect(detectDecision('')).toBeNull();
  });

  it.each([
    ['Entscheidung: Wir migrieren auf Node 22, denn Node 18 ist EOL.', 'Wir migrieren auf Node 22', 'Node 18 ist EOL.'],
    ['Beschluss – Release jeden Dienstag damit Support planen kann', 'Release jeden Dienstag', 'Support planen kann'],
    ['Wir nehmen Variante B, da sie günstiger ist.', 'Wir nehmen Variante B', 'sie günstiger ist.'],
  ])('strips German prefixes and splits German reasons: %s', (text, statement, rationale) => {
    expect(detectDecision(text)).toEqual({ statement, rationale });
  });

  it.each([
    'Wir haben uns geeinigt, Jira statt Trello zu nutzen.',
    'Ist beschlossen: kein Deploy am Freitag.',
    'The team will go with trunk-based development.',
    'Final call: no more feature flags in core.',
    'Agreed to drop the legacy importer.',
  ])('recognises the decision marker in: %s', (text) => {
    expect(detectDecision(text)).toEqual({ statement: text, rationale: null });
  });

  it.each([
    ["We've agreed to freeze the API since partners depend on it.", "We've agreed to freeze the API", 'partners depend on it.'],
    ['We have chosen Vercel due to preview deployments.', 'We have chosen Vercel', 'preview deployments.'],
    ["We're going with Kafka so that replays are possible.", "We're going with Kafka", 'replays are possible.'],
  ])('splits English reasons after since / due to / so that: %s', (text, statement, rationale) => {
    expect(detectDecision(text)).toEqual({ statement, rationale });
  });

  it.each([
    'We decided to keep the API as it is.',
    'We decided to leave the config as it was before.',
    'Wir haben entschieden, dass wir da hart bleiben.',
    'Wir haben beschlossen, die Daten da zu lassen, wo sie sind.',
  ])('does not cut a decision at a non-causal "as it" / "da": %s', (text) => {
    expect(detectDecision(text)).toEqual({ statement: text, rationale: null });
  });

  it.each([
    ['We decided to use Postgres, as it supports joins.', 'We decided to use Postgres', 'supports joins.'],
    ['Wir nehmen Postgres, da Billing Joins braucht.', 'Wir nehmen Postgres', 'Billing Joins braucht.'],
  ])('still splits a causal ", as it" / ", da" after a comma: %s', (text, statement, rationale) => {
    expect(detectDecision(text)).toEqual({ statement, rationale });
  });

  it('takes the reason from a following German "Begründung:" or "Grund -" sentence', () => {
    expect(detectDecision('Wir haben festgelegt, dass Tests Pflicht sind.\nBegründung: zu viele Bugs in Prod.')).toEqual({
      statement: 'Wir haben festgelegt, dass Tests Pflicht sind.',
      rationale: 'zu viele Bugs in Prod.',
    });
    expect(detectDecision('Wir haben entschieden, Stripe zu nutzen.\nGrund - PayPal kann keine Teilzahlung.')?.rationale).toBe(
      'PayPal kann keine Teilzahlung.',
    );
  });

  it('takes the reason from a following "Because ..." sentence', () => {
    expect(detectDecision('We decided to ship weekly. Because daily is too much.')?.rationale).toBe('daily is too much.');
  });

  it('does not treat an unrelated next sentence as the reason', () => {
    expect(detectDecision('We decided to ship weekly. CI is green.')?.rationale).toBeNull();
  });

  it.each([
    'Not yet decided which vendor.',
    'Vendor choice is still to be decided.',
    'The vendor is undecided.',
    'Das ist noch nicht beschlossen.',
    'Wir haben das noch nicht festgelegt.',
    'Wir haben das Thema besprochen.',
  ])('ignores undecided or non-decision text: %s', (text) => {
    expect(detectDecision(text)).toBeNull();
  });

  it('skips a leading question and finds the decision after it', () => {
    expect(detectDecision('Should we use MySQL? We decided to use Postgres instead.')).toEqual({
      statement: 'We decided to use Postgres instead.',
      rationale: null,
    });
  });

  it('uses only the first decision when a comment contains several', () => {
    expect(detectDecision('Decision: use Kafka for events. We also agreed to drop RabbitMQ.')?.statement).toBe(
      'use Kafka for events.',
    );
  });

  it('rejects statements shorter than 8 characters', () => {
    expect(detectDecision('Decision: ok')).toBeNull();
  });

  it('trims trailing commas and collapses whitespace', () => {
    expect(detectDecision('Decision:   use    Kafka,')?.statement).toBe('use Kafka');
  });

  it('caps very long reasons at 400 characters', () => {
    const result = detectDecision(`Decision: use Postgres because ${'r'.repeat(500)}`);
    expect(result?.rationale?.length).toBe(400);
    expect(result?.rationale?.endsWith('…')).toBe(true);
  });

  it('caps very long statements', () => {
    const result = detectDecision(`Decision: ${'x'.repeat(400)}`);
    expect(result?.statement.length).toBeLessThanOrEqual(280);
    expect(result?.statement.endsWith('…')).toBe(true);
  });
});
