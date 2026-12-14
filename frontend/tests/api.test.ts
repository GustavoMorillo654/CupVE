import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { apiUrl, resolveApiUrl } from '../src/utils/api.ts';

describe('resolveApiUrl', () => {
  it('keeps paths relative when baseUrl is empty', () => {
    assert.equal(resolveApiUrl('/api/rates'), '/api/rates');
    assert.equal(resolveApiUrl('api/rates', '  '), '/api/rates');
  });

  it('joins baseUrl and path cleanly without duplicate slashes', () => {
    assert.equal(resolveApiUrl('/api/rates', 'https://cupve.vercel.app/'), 'https://cupve.vercel.app/api/rates');
    assert.equal(resolveApiUrl('api/rates/refresh', 'https://cupve.vercel.app///'), 'https://cupve.vercel.app/api/rates/refresh');
  });
});

describe('apiUrl', () => {
  it('falls back to relative path when VITE_API_BASE_URL is unset', () => {
    assert.equal(apiUrl('/api/rates'), '/api/rates');
  });
});
