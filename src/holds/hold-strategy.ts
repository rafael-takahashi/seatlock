export enum HoldStrategy {
  PESSIMISTIC = 'pessimistic',
  OPTIMISTIC = 'optimistic',
}

export function parseHoldStrategy(value: string | undefined): HoldStrategy {
  if (value === undefined) {
    return HoldStrategy.PESSIMISTIC;
  }
  const strategies = Object.values(HoldStrategy) as string[];
  if (!strategies.includes(value)) {
    throw new Error(
      `HOLD_STRATEGY must be one of ${strategies.join(', ')}, got "${value}"`,
    );
  }
  return value as HoldStrategy;
}
