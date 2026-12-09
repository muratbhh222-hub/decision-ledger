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

  it('caps very long statements', () => {
    const result = detectDecision(`Decision: ${'x'.repeat(400)}`);
    expect(result?.statement.length).toBeLessThanOrEqual(280);
    expect(result?.statement.endsWith('…')).toBe(true);
  });
});
