import { ref, onMounted, onUnmounted } from 'vue';
import type { RatesResponse } from '../types/rates';
import { apiUrl } from '../utils/api';

const STORAGE_KEY = 'cupve:rates:v1';
const RETRY_SECONDS = 30;

const loadStoredRates = (): RatesResponse | null => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    const parsed = stored ? (JSON.parse(stored) as RatesResponse) : null;
    return parsed?.bcvUsd && parsed.bcvEur && parsed.binanceUsdt && parsed.cucutaCop ? parsed : null;
  } catch {
    return null;
  }
};

const rates = ref<RatesResponse | null>(loadStoredRates());
const isLoading = ref<boolean>(!rates.value);
const isRefreshing = ref<boolean>(false);
const errorMessage = ref<string | null>(null);
const secondsUntilRefresh = ref<number>(0);
// Minute-resolution clock for "hace X min" labels.
const nowMinute = ref<number>(Date.now());

let countdownInterval: number | undefined;
let refreshAt = 0;
let requestInFlight = false;

/**
 * Composable for managing exchange rates: last response kept in localStorage and shown
 * instantly, background refresh, and a countdown that pauses while the tab is hidden.
 */
export function useRates() {
  const scheduleRefresh = (seconds: number): void => {
    refreshAt = Date.now() + seconds * 1000;
    secondsUntilRefresh.value = seconds;
  };

  /**
   * Fetch rates from FastAPI backend.
   * @param force - If true, requests the backend to bypass its cache and fetch fresh rates.
   */
  const fetchRates = async (force: boolean = false): Promise<void> => {
    if (requestInFlight) return;
    requestInFlight = true;
    try {
      if (force) {
        isRefreshing.value = true;
      } else if (!rates.value) {
        isLoading.value = true;
      }

      const endpoint = force ? '/api/rates/refresh' : '/api/rates';
      const method = force ? 'POST' : 'GET';

      const response = await fetch(apiUrl(endpoint), { method });
      if (!response.ok) {
        throw new Error(`El servidor respondió con estado ${response.status}`);
      }

      const data: RatesResponse = await response.json();
      rates.value = data;
      errorMessage.value = null;
      nowMinute.value = Date.now();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Storage full or unavailable: rates just won't be available offline.
      }
      // The CDN may serve a response that is already partway through (or past) its TTL.
      const ttl = data.cacheTtlSeconds || 300;
      const age = force ? 0 : Math.max(0, (Date.now() - new Date(data.cachedAt).getTime()) / 1000 || 0);
      scheduleRefresh(Math.round(Math.min(ttl, Math.max(RETRY_SECONDS, ttl - age))));
    } catch (err: unknown) {
      errorMessage.value = err instanceof Error ? err.message : 'No se pudieron obtener las tasas';
      console.error('Rates fetch error:', err);
      // Wait before auto-retrying to avoid hammering server/network
      scheduleRefresh(RETRY_SECONDS);
    } finally {
      requestInFlight = false;
      isLoading.value = false;
      isRefreshing.value = false;
    }
  };

  /**
   * Manual refresh handler triggered by the user clicking the refresh button.
   */
  const refreshManually = async (): Promise<void> => {
    if (isRefreshing.value) return;
    await fetchRates(true);
  };

  const tick = (): void => {
    const now = Date.now();
    if (now - nowMinute.value >= 60000) nowMinute.value = now;
    secondsUntilRefresh.value = Math.max(0, Math.ceil((refreshAt - now) / 1000));
    if (secondsUntilRefresh.value === 0) {
      fetchRates(false);
    }
  };

  const stopCountdown = (): void => {
    if (countdownInterval) clearInterval(countdownInterval);
    countdownInterval = undefined;
  };

  const startCountdown = (): void => {
    stopCountdown();
    countdownInterval = window.setInterval(tick, 1000);
  };

  // No timers while the tab is hidden; catch up as soon as it is visible again.
  const handleVisibilityChange = (): void => {
    if (document.hidden) {
      stopCountdown();
    } else {
      tick();
      startCountdown();
    }
  };

  onMounted(() => {
    fetchRates();
    if (!document.hidden) startCountdown();
    document.addEventListener('visibilitychange', handleVisibilityChange);
  });

  onUnmounted(() => {
    stopCountdown();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  });

  return {
    rates,
    isLoading,
    isRefreshing,
    errorMessage,
    secondsUntilRefresh,
    nowMinute,
    fetchRates,
    refreshManually,
  };
}
