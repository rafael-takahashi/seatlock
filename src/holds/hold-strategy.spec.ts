import { HoldStrategy, parseHoldStrategy } from './hold-strategy';

describe('parseHoldStrategy', () => {
  it('defaults to pessimistic', () => {
    expect(parseHoldStrategy(undefined)).toBe(HoldStrategy.PESSIMISTIC);
  });

  it.each(Object.values(HoldStrategy))('accepts %s', (strategy) => {
    expect(parseHoldStrategy(strategy)).toBe(strategy);
  });

  it('rejects unknown strategies', () => {
    expect(() => parseHoldStrategy('optimistc')).toThrow(
      'HOLD_STRATEGY must be one of pessimistic, optimistic, got "optimistc"',
    );
  });
});
