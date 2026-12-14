import { ref } from 'vue';
import type { RatesResponse } from '../types/rates';

const STORAGE_KEY = 'cupve:cop:v1';

export interface ManualCopRates {
  /** Pesos per dollar, or null to use the automatic rate. */
  copPerUsd: number | null;
  /** Pesos per bolívar, or null to use the automatic rate. */
  copPerVes: number | null;
}

const valid = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const load = (): ManualCopRates => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { copPerUsd: valid(stored.copPerUsd), copPerVes: valid(stored.copPerVes) };
  } catch {
    return { copPerUsd: null, copPerVes: null };
  }
};

// Shared by every component: the rates are a single user setting.
const manualCop = ref<ManualCopRates>(load());

/**
 * Peso rates typed by the user, kept in this browser. They replace the automatic
 * Cúcuta rates, which rarely match what is actually traded at the border.
 */
export function useCopRates() {
  const saveManualCop = (next: ManualCopRates): void => {
    manualCop.value = { copPerUsd: valid(next.copPerUsd), copPerVes: valid(next.copPerVes) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(manualCop.value));
    } catch {
      // Storage unavailable: the rates still apply until the page is closed.
    }
  };

  return { manualCop, saveManualCop };
}

/** Returns the rates with the user's peso rates applied over the automatic ones. */
export function applyManualCop(rates: RatesResponse | null, manual: ManualCopRates): RatesResponse | null {
  if (!rates || (!manual.copPerUsd && !manual.copPerVes)) return rates;
  const cop = rates.cucutaCop;
  return {
    ...rates,
    cucutaCop: {
      ...cop,
      sell: manual.copPerUsd ?? cop.sell,
      buy: manual.copPerVes ?? cop.buy,
      rate: manual.copPerVes ? 1 / manual.copPerVes : cop.rate,
      source: 'Tasa manual',
      isFallback: false,
      isManual: true,
    },
  };
}
