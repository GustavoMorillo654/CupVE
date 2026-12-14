import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ref } from 'vue';
import { useConverter } from '../src/composables/useConverter.ts';
import type { RatesResponse } from '../src/types/rates.ts';

const sampleRates: RatesResponse = {
  bcvUsd: {
    name: 'Dólar BCV',
    currency: 'USD',
    symbol: '$',
    rate: 900,
    source: 'BCV',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  bcvEur: {
    name: 'Euro BCV',
    currency: 'EUR',
    symbol: '€',
    rate: 1000,
    source: 'BCV',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  binanceUsdt: {
    name: 'Binance USDT',
    currency: 'USDT',
    symbol: '₮',
    rate: 1100,
    buy: 1095,
    sell: 1105,
    source: 'Binance P2P',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  cucutaCop: {
    name: 'Peso Cúcuta',
    currency: 'COP',
    symbol: 'COP',
    rate: 0.3,
    buy: 3.33,
    sell: 3300,
    source: 'Mercado Cúcuta',
    lastUpdated: '2026-12-14T00:00:00Z',
  },
  cachedAt: '2026-12-14T00:00:00Z',
  cacheTtlSeconds: 300,
};

describe('useConverter', () => {
  it('converts bidirectionally for USD, EUR, and USDT', () => {
    const ratesRef = ref<RatesResponse | null>(sampleRates);
    const converter = useConverter(ratesRef);

    // Default: $20 at BCV 900 => 18000 Bs.
    assert.equal(converter.vesInput.value, '18000');

    converter.handleVesChange('45000');
    assert.equal(converter.foreignInput.value, '50');

    converter.selectRate('binance_usdt');
    converter.applyPreset(10);
    assert.equal(converter.vesInput.value, '11000');
  });

  it('handles COP <-> VES and COP <-> USD modes plus default amount switching', () => {
    const ratesRef = ref<RatesResponse | null>(sampleRates);
    const converter = useConverter(ratesRef);

    converter.selectRate('cucuta_cop');
    assert.equal(converter.foreignInput.value, '100000');
    assert.equal(converter.vesInput.value, '30000');

    converter.setCopTargetCurrency('USD');
    converter.handleForeignChange('6600');
    assert.equal(converter.vesInput.value, '2');

    converter.handleVesChange('10');
    assert.equal(converter.foreignInput.value, '33000');

    converter.selectRate('bcv_usd');
    assert.equal(converter.foreignInput.value, '20');
  });

  it('toggles direction and clears opposite field on empty input', () => {
    const ratesRef = ref<RatesResponse | null>(sampleRates);
    const converter = useConverter(ratesRef);

    assert.equal(converter.conversionDirection.value, 'FOREIGN_TO_VES');
    converter.toggleDirection();
    assert.equal(converter.conversionDirection.value, 'VES_TO_FOREIGN');

    converter.handleForeignChange('');
    assert.equal(converter.vesInput.value, '');
  });
});
