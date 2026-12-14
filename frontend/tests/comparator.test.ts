import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateComparison } from '../src/utils/comparator.ts';

describe('calculateComparison', () => {
  it('computes Supermarket IGTF (3 %) comparison favoring bolívares when USDT gap is wide', () => {
    const res = calculateComparison({
      price: 100,
      bcvRate: 939.32,
      usdtRate: 1088.83,
      copPerUsd: 3300,
      discountPercent: 0,
      applyIgtf: true,
    });

    assert.equal(res.cashCost, 103);
    assert.equal(res.igtfAmount, 3);
    assert.equal(res.cashCostCop, 339900);
    assert.equal(res.vesToPay, 93932);
    assert.equal(res.winner, 'ves');
    assert.ok(Math.abs(res.usdtCost - 86.2687) < 0.001);
    assert.ok(Math.abs(res.breakEvenUsdt - 911.9611) < 0.001);
  });

  it('computes real discount threshold and flips winner to cash when discount beats gap', () => {
    const res = calculateComparison({
      price: 100,
      bcvRate: 939.32,
      usdtRate: 1088.83,
      copPerUsd: 3300,
      discountPercent: 20,
      applyIgtf: false,
    });

    assert.equal(res.cashCost, 80);
    assert.equal(res.igtfAmount, 0);
    assert.equal(res.winner, 'cash');
    assert.ok(Math.abs(res.breakEvenDiscount - 13.7312) < 0.001);
  });

  it('returns null winner when price or usdtRate is zero', () => {
    const res = calculateComparison({
      price: 0,
      bcvRate: 900,
      usdtRate: 1000,
      copPerUsd: 3200,
      discountPercent: 10,
      applyIgtf: false,
    });
    assert.equal(res.winner, null);
  });
});
