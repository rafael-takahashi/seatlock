export function parseTrustProxy(value: string | undefined): number | undefined {
  if (value === undefined) {
    return undefined;
  }
  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 0) {
    throw new Error(
      `TRUST_PROXY must be a non-negative integer (number of proxy hops), got "${value}"`,
    );
  }
  return hops;
}

export function parseCorsOrigins(value: string | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin !== '')
    .map((origin) => {
      if (origin === '*') {
        throw new Error('CORS_ORIGINS must list exact origins, not "*"');
      }
      let parsed: URL;
      try {
        parsed = new URL(origin);
      } catch {
        throw new Error(`CORS_ORIGINS has an invalid origin: "${origin}"`);
      }
      if (parsed.origin !== origin) {
        throw new Error(
          `CORS_ORIGINS entries must be bare origins like "${parsed.origin}", got "${origin}"`,
        );
      }
      return origin;
    });
}
