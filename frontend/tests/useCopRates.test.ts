import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { RatesResponse } from '../src/types/rates.ts';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, val: string) => store.set(key, String(val)),
    removeItem: (key: string) => store.delete(key),
    clear: () => store.clear(),
  },
});

const { applyManualCop, useCopRates } = await import('../src/composables/useCopRates.ts');

const baseRates: RatesResponse = {
  bcvUsd: {
    name: 'Dólar BCV',
    currency: 'USD',
    symbol: '$',
    rate: 939.32,
    source: 'BCV',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  bcvEur: {
    name: 'Euro BCV',
    currency: 'EUR',
    symbol: '€',
    rate: 1014.04,
    source: 'BCV',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  binanceUsdt: {
    name: 'Binance USDT',
    currency: 'USDT',
    symbol: '₮',
    rate: 1088.83,
    buy: 1086.49,
    sell: 1091.17,
    source: 'Binance P2P',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  cucutaCop: {
    name: 'Peso Cúcuta',
    currency: 'COP',
    symbol: 'COP',
    rate: 0.3115,
    buy: 3.21,
    sell: 3300,
    source: 'Mercado Cúcuta',
    lastUpdated: '2026-12-14T00:00:00Z',
    isFallback: true,
  },
  cachedAt: '2026-12-14T00:00:00Z',
  cacheTtlSeconds: 300,
};

describe('applyManualCop', () => {
  it('returns the original rates when no manual COP override is set', () => {
    assert.equal(applyManualCop(baseRates, { copPerUsd: null, copPerVes: null }), baseRates);
    assert.equal(applyManualCop(null, { copPerUsd: 3400, copPerVes: null }), null);
  });

  it('overrides sell/buy/rate and marks the rate as manual', () => {
    const updated = applyManualCop(baseRates, { copPerUsd: 3500, copPerVes: 4 });
    assert.ok(updated);
    assert.equal(updated.cucutaCop.sell, 3500);
    assert.equal(updated.cucutaCop.buy, 4);
    assert.equal(updated.cucutaCop.rate, 0.25);
    assert.equal(updated.cucutaCop.isManual, true);
    assert.equal(updated.cucutaCop.isFallback, false);
    assert.equal(updated.cucutaCop.source, 'Tasa manual');
  });
});

describe('useCopRates', () => {
  it('filters invalid manual values and persists valid ones in localStorage', () => {
    const { manualCop, saveManualCop } = useCopRates();
    saveManualCop({ copPerUsd: -10, copPerVes: 3.5 });
    assert.deepEqual(manualCop.value, { copPerUsd: null, copPerVes: 3.5 });
    assert.equal(store.get('cupve:cop:v1'), JSON.stringify({ copPerUsd: null, copPerVes: 3.5 }));

    saveManualCop({ copPerUsd: null, copPerVes: null });
    assert.deepEqual(manualCop.value, { copPerUsd: null, copPerVes: null });
  });
});
