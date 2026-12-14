import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatNumber, parseLocaleNumber, timeAgo } from '../src/utils/format.ts';

describe('formatNumber', () => {
  it('formats numbers using Venezuelan thousands and decimal separators', () => {
    assert.equal(formatNumber(1234.56), '1.234,56');
    assert.equal(formatNumber(939.32), '939,32');
    assert.equal(formatNumber(3300, 0, 2), '3.300');
  });

  it('guards against non-finite values', () => {
    assert.equal(formatNumber(Number.NaN), '0,00');
    assert.equal(formatNumber(Number.POSITIVE_INFINITY), '0,00');
  });
});

describe('parseLocaleNumber', () => {
  it('parses Venezuelan, US, and pasted currency amounts', () => {
    assert.equal(parseLocaleNumber('1.234,56'), 1234.56);
    assert.equal(parseLocaleNumber('1234,56'), 1234.56);
    assert.equal(parseLocaleNumber('1234.56'), 1234.56);
    assert.equal(parseLocaleNumber('1,234.56'), 1234.56);
    assert.equal(parseLocaleNumber('1.000'), 1000);
    assert.equal(parseLocaleNumber('$ 3.200'), 3200);
    assert.equal(parseLocaleNumber('3.200 COP'), 3200);
  });

  it('rejects negative, empty, or malformed strings', () => {
    assert.equal(parseLocaleNumber(''), null);
    assert.equal(parseLocaleNumber('-50'), null);
    assert.equal(parseLocaleNumber('12,34,56'), null);
    assert.equal(parseLocaleNumber('12.34.56'), null);
    assert.equal(parseLocaleNumber('abc'), null);
  });
});

describe('timeAgo', () => {
  it('formats relative elapsed minutes, hours, and days', () => {
    const now = Date.UTC(2026, 11, 14, 12, 0, 0);
    assert.equal(timeAgo(new Date(now - 20_000).toISOString(), now), 'ahora');
    assert.equal(timeAgo(new Date(now - 5 * 60_000).toISOString(), now), 'hace 5 min');
    assert.equal(timeAgo(new Date(now - 3 * 3_600_000).toISOString(), now), 'hace 3 h');
    assert.equal(timeAgo(new Date(now - 48 * 3_600_000).toISOString(), now), 'hace 2 d');
    assert.equal(timeAgo('not-a-date', now), '');
  });
});
