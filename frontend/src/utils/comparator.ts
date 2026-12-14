export const IGTF_RATE = 0.03;

export interface ComparisonInput {
  price: number;
  bcvRate: number;
  usdtRate: number;
  copPerUsd: number;
  discountPercent: number;
  applyIgtf: boolean;
}

export interface ComparisonMetrics {
  igtfRate: number;
  cashCost: number;
  cashCostCop: number;
  vesToPay: number;
  usdtCost: number;
  winner: 'cash' | 'ves' | null;
  savingsAmount: number;
  igtfAmount: number;
  savingsPercent: number;
  breakEvenDiscount: number;
  breakEvenUsdt: number;
}

/**
 * Computes cash vs bolívares (from USDT) payment comparison metrics,
 * including IGTF surcharge and break-even thresholds.
 */
export function calculateComparison(input: ComparisonInput): ComparisonMetrics {
  const price = Math.max(0, input.price);
  const discountPercent = Math.min(100, Math.max(0, input.discountPercent));
  const igtfRate = input.applyIgtf ? IGTF_RATE : 0;

  const discountedPrice = price * (1 - discountPercent / 100);
  const igtfAmount = discountedPrice * igtfRate;
  const cashCost = discountedPrice * (1 + igtfRate);
  const cashCostCop = cashCost * input.copPerUsd;

  const vesToPay = price * input.bcvRate;
  const usdtCost = input.usdtRate > 0 ? vesToPay / input.usdtRate : 0;

  const winner: 'cash' | 'ves' | null =
    price <= 0 || input.usdtRate <= 0 ? null : cashCost < usdtCost ? 'cash' : 'ves';

  const savingsAmount = Math.abs(cashCost - usdtCost);
  const worse = Math.max(cashCost, usdtCost);
  const savingsPercent = worse > 0 ? (savingsAmount / worse) * 100 : 0;

  const breakEvenDiscount =
    input.usdtRate > 0 ? Math.max(0, (1 - input.bcvRate / input.usdtRate / (1 + igtfRate)) * 100) : 0;
  const breakEvenUsdt = input.bcvRate > 0 ? input.bcvRate / (1 + IGTF_RATE) : 0;

  return {
    igtfRate,
    cashCost,
    cashCostCop,
    vesToPay,
    usdtCost,
    winner,
    savingsAmount,
    igtfAmount,
    savingsPercent,
    breakEvenDiscount,
    breakEvenUsdt,
  };
}
