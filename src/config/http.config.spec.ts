import { parseCorsOrigins, parseTrustProxy } from './http.config';

describe('parseTrustProxy', () => {
  it('is off when unset', () => {
    expect(parseTrustProxy(undefined)).toBeUndefined();
  });

  it('parses the number of proxy hops', () => {
    expect(parseTrustProxy('1')).toBe(1);
  });

  it.each(['true', '-1', '1.5', 'loopback'])('rejects "%s"', (value) => {
    expect(() => parseTrustProxy(value)).toThrow('TRUST_PROXY');
  });
});

describe('parseCorsOrigins', () => {
  it('allows nothing when unset', () => {
    expect(parseCorsOrigins(undefined)).toEqual([]);
  });

  it('parses a comma-separated list of origins', () => {
    expect(
      parseCorsOrigins('http://localhost:5173, https://seatlock.example.com'),
    ).toEqual(['http://localhost:5173', 'https://seatlock.example.com']);
  });

  it('rejects the wildcard', () => {
    expect(() => parseCorsOrigins('https://a.example.com,*')).toThrow(
      'not "*"',
    );
  });

  it.each([
    ['a trailing slash', 'https://seatlock.example.com/'],
    ['a path', 'https://seatlock.example.com/app'],
    ['no scheme', 'seatlock.example.com'],
  ])('rejects an origin with %s', (_, value) => {
    expect(() => parseCorsOrigins(value)).toThrow('CORS_ORIGINS');
  });
});
