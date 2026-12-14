<template>
  <div class="min-h-screen flex flex-col relative text-slate-900 dark:text-slate-100 selection:bg-emerald-400 selection:text-slate-950 font-sans">
    <a
      href="#contenido"
      class="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:top-2 focus:left-2 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-yellow-300 focus:text-slate-950 focus:font-black"
    >
      Saltar al contenido
    </a>
    <div class="mesh-bg" aria-hidden="true"></div>

    <HeaderNavbar
      :isRefreshing="isRefreshing"
      :secondsUntilRefresh="secondsUntilRefresh"
      :statusText="statusText"
      :isStale="isStale"
      @refresh="refreshManually"
    />

    <main id="contenido" class="flex-1 max-w-[90rem] w-full mx-auto px-3 sm:px-5 lg:px-8 py-3 sm:py-5 lg:py-8">
      <p class="sr-only" aria-live="polite">{{ refreshAnnouncement }}</p>

      <Transition name="fade" mode="out-in">
        <!-- Loading skeleton, same shape as the real layout -->
        <div v-if="isLoading && !rates" key="skeleton" class="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 lg:gap-6 items-start" aria-busy="true" aria-label="Cargando tasas">
          <div class="space-y-3 sm:space-y-4">
          <div class="grid grid-cols-2 gap-2.5 sm:gap-4">
            <div v-for="i in 4" :key="i" class="comic-panel p-3 sm:p-4 h-36 sm:h-44 animate-pulse flex flex-col justify-between">
              <div class="flex items-center gap-2">
                <div class="w-8 h-8 sm:w-10 sm:h-10 skeleton-block rounded-xl"></div>
                <div class="w-20 h-4 skeleton-block rounded"></div>
              </div>
              <div class="w-28 h-8 skeleton-block rounded-lg"></div>
              <div class="w-24 h-3 skeleton-block rounded"></div>
            </div>
          </div>
          <div class="h-12 w-full rounded-xl skeleton-block animate-pulse"></div>
          </div>
          <div class="comic-panel p-5 h-80 animate-pulse flex flex-col justify-between">
            <div class="w-40 h-6 skeleton-block rounded-lg"></div>
            <div class="h-12 skeleton-block rounded-xl"></div>
            <div class="h-12 skeleton-block rounded-xl"></div>
            <div class="h-10 skeleton-block rounded-xl"></div>
          </div>
        </div>

        <!-- Nothing to show: no connection and no stored rates -->
        <div
          v-else-if="!rates"
          key="error"
          role="alert"
          class="comic-panel p-6 max-w-xl mx-auto !border-rose-600 text-center space-y-3"
        >
          <h2 class="text-rose-700 dark:text-rose-400 font-black text-lg">No se pudieron cargar las tasas</h2>
          <p class="text-sm text-slate-700 dark:text-slate-300 font-semibold">
            Revisa tu conexión e inténtalo de nuevo. {{ errorMessage }}
          </p>
          <button
            type="button"
            @click="refreshManually"
            class="comic-button min-h-11 px-4 bg-yellow-300 text-slate-950 text-sm hover:bg-yellow-200"
          >
            Reintentar
          </button>
        </div>

        <div
          v-else
          key="dashboard"
          class="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4 lg:gap-6 items-start lg:items-stretch"
        >
          <!-- Rates: a plain stack on small screens, one panel on desktop -->
          <section
            aria-labelledby="rates-title"
            class="min-w-0 lg:flex lg:flex-col lg:rounded-2xl lg:border-2 lg:border-slate-900 lg:bg-white lg:shadow-[5px_5px_0px_0px_rgba(15,23,42,1)] lg:dark:border-slate-500 lg:dark:bg-slate-900 lg:dark:shadow-[5px_5px_0px_0px_rgba(52,211,153,0.35)]"
          >
            <div class="flex items-center justify-between gap-3 lg:px-6 lg:py-3 lg:border-b-2 lg:border-slate-900 lg:dark:border-slate-500">
              <h2 id="rates-title" class="text-sm sm:text-base lg:text-xl font-black text-slate-900 dark:text-white">
                Tasas de cambio
              </h2>
              <button
                type="button"
                class="min-h-11 px-2 -mr-2 lg:mr-0 lg:px-3 rounded-lg lg:border lg:border-emerald-700/60 lg:dark:border-emerald-400/50 inline-flex items-center gap-1.5 text-xs sm:text-sm lg:text-base font-bold text-emerald-800 dark:text-emerald-400 hover:underline underline-offset-2 lg:hover:no-underline lg:hover:bg-emerald-50 lg:dark:hover:bg-emerald-950/60"
                @click="isCopSettingsOpen = true"
              >
                <Settings2 class="w-4 h-4" aria-hidden="true" />
                Tasas de pesos
              </button>
            </div>

            <div class="mt-2 lg:mt-0 lg:p-6 space-y-3 sm:space-y-4 lg:flex-1 lg:flex lg:flex-col">
            <div class="grid grid-cols-2 gap-2.5 sm:gap-4 lg:flex-1">
              <RateCard
                v-for="(card, index) in rateCards"
                :key="card.key"
                :rateItem="card.item"
                :isActive="selectedRateKey === card.key"
                :cardType="card.key"
                :index="index"
                :now="nowMinute"
                @select="handleSelectRate(card.key)"
              />
            </div>
          <!-- Brecha cambiaria: stated once -->
          <div
            class="pop-in comic-box px-3.5 py-2.5 lg:px-5 lg:py-3.5 bg-amber-200 text-slate-950 dark:bg-amber-300 dark:!border-amber-200 flex flex-wrap items-center gap-x-3 gap-y-1"
            style="--i: 4"
          >
            <TrendingUp class="w-5 h-5 flex-shrink-0" aria-hidden="true" />
            <span class="text-sm font-bold">Brecha entre USDT y dólar BCV:</span>
            <span class="text-base font-black font-mono tabular-nums">
              {{ exchangeGapPercent >= 0 ? '+' : '' }}<AnimatedNumber :value="exchangeGapPercent" :decimals="1" /> %
            </span>
            <span class="text-sm font-semibold">
              Bs. <AnimatedNumber :value="exchangeGapAmount" /> por dólar
            </span>
          </div>
            </div>
          </section>

          <div class="space-y-3 sm:space-y-4 min-w-0 lg:flex lg:flex-col">
          <!-- Tool switcher -->
          <div class="segmented" role="tablist" aria-label="Herramientas">
            <button
              v-for="tab in tabs"
              :key="tab.id"
              :id="`tab-${tab.id}`"
              type="button"
              role="tab"
              :aria-selected="activeMobileTab === tab.id"
              :aria-controls="`${tab.id}-section`"
              @click="activeMobileTab = tab.id"
              class="segmented-item"
              :class="{ '!bg-emerald-400 !text-slate-950': activeMobileTab === tab.id }"
            >
              <component :is="tab.icon" class="w-4 h-4" aria-hidden="true" />
              {{ tab.label }}
            </button>
          </div>

          <div
            v-show="activeMobileTab === 'converter'"
            id="converter-section"
            role="tabpanel"
            aria-labelledby="tab-converter"
            class="panel-in lg:flex-1"
          >
            <CurrencyConverter
              ref="converterRef"
              :rates="effectiveRates"
              @rateChange="handleConverterRateChange"
              @configureCop="isCopSettingsOpen = true"
            />
          </div>

          <div
            v-for="mode in comparatorModes"
            v-show="activeMobileTab === mode"
            :key="mode"
            :id="`${mode}-section`"
            role="tabpanel"
            :aria-labelledby="`tab-${mode}`"
            class="panel-in lg:flex-1"
          >
            <PaymentComparator :rates="effectiveRates" :mode="mode" />
          </div>
          </div>
        </div>
      </Transition>
    </main>

    <CopSettingsModal
      :open="isCopSettingsOpen"
      :automatic="rates?.cucutaCop ?? null"
      @close="isCopSettingsOpen = false"
    />

    <footer class="w-full border-t-2 border-slate-900 dark:border-slate-500 py-3 px-4 sm:px-6 bg-white dark:bg-slate-950 mt-auto">
      <div class="max-w-[90rem] lg:px-4 mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400 text-center md:text-left">
        <p>
          Datos referenciales de fuentes públicas (BCV y Binance P2P). Sin intermediación financiera.
        </p>
        <p class="md:whitespace-nowrap">
          © 2026 CupVE · Hecho por
          <a
            href="https://github.com/GustavoMorillo654"
            target="_blank"
            rel="noopener noreferrer"
            class="font-bold underline underline-offset-2 text-emerald-800 dark:text-emerald-400 inline-flex items-center gap-0.5 py-1"
          >
            Gustavo Morillo
            <ExternalLink class="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </p>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { ExternalLink, TrendingUp, ArrowLeftRight, Percent, ShoppingCart, Settings2 } from 'lucide-vue-next';
import HeaderNavbar from './components/HeaderNavbar.vue';
import RateCard from './components/RateCard.vue';
import AnimatedNumber from './components/AnimatedNumber.vue';
import CurrencyConverter from './components/CurrencyConverter.vue';
import PaymentComparator from './components/PaymentComparator.vue';
import CopSettingsModal from './components/CopSettingsModal.vue';
import { useCopRates, applyManualCop } from './composables/useCopRates';
import { useRates } from './composables/useRates';
import { timeAgo } from './utils/format';
import type { RateItem, RateKey } from './types/rates';

const {
  rates,
  isLoading,
  isRefreshing,
  errorMessage,
  secondsUntilRefresh,
  nowMinute,
  refreshManually,
} = useRates();

// Reference to the CurrencyConverter component instance
const converterRef = ref<InstanceType<typeof CurrencyConverter> | null>(null);

const selectedRateKey = ref<RateKey>('bcv_usd');

const handleConverterRateChange = (key: RateKey) => {
  selectedRateKey.value = key;
};

const { manualCop } = useCopRates();
const isCopSettingsOpen = ref<boolean>(false);

/** Server rates with the user's own peso rates applied. */
const effectiveRates = computed(() => applyManualCop(rates.value, manualCop.value));

const rateCards = computed<{ key: RateKey; item: RateItem }[]>(() => {
  const data = effectiveRates.value;
  if (!data) return [];
  return [
    { key: 'bcv_usd', item: data.bcvUsd },
    { key: 'bcv_eur', item: data.bcvEur },
    { key: 'binance_usdt', item: data.binanceUsdt },
    { key: 'cucuta_cop', item: data.cucutaCop },
  ];
});

/** Rates on screen could not be refreshed (offline or server error). */
const isStale = computed<boolean>(() => !!errorMessage.value && !!rates.value);

const statusText = computed<string>(() => {
  if (!rates.value) return isLoading.value ? 'Cargando tasas…' : 'Sin conexión';
  const ago = timeAgo(rates.value.cachedAt, nowMinute.value);
  if (isStale.value) return `Sin conexión · datos de ${ago === 'ahora' ? 'hace un momento' : ago}`;
  return ago === 'ahora' ? 'Actualizado ahora' : `Actualizado ${ago}`;
});

const refreshAnnouncement = ref<string>('');
watch(
  () => rates.value?.cachedAt,
  (current, previous) => {
    if (current && previous) refreshAnnouncement.value = `Tasas actualizadas (${new Date().toLocaleTimeString('es-VE')})`;
  }
);

/**
 * Exchange rate gap percentage between Binance USDT and BCV USD:
 * ((USDT - BCV) / BCV) * 100
 */
const exchangeGapPercent = computed<number>(() => {
  if (!rates.value || rates.value.bcvUsd.rate <= 0) return 0;
  const bcv = rates.value.bcvUsd.rate;
  const usdt = rates.value.binanceUsdt.rate;
  return ((usdt - bcv) / bcv) * 100;
});

/**
 * Absolute currency difference in Bolivares between Binance USDT and BCV USD.
 */
const exchangeGapAmount = computed<number>(() => {
  if (!rates.value) return 0;
  return rates.value.binanceUsdt.rate - rates.value.bcvUsd.rate;
});

type ToolTab = 'converter' | 'discount' | 'igtf';
const tabs: { id: ToolTab; label: string; icon: typeof ArrowLeftRight }[] = [
  { id: 'converter', label: 'Conversor', icon: ArrowLeftRight },
  { id: 'discount', label: 'Descuento', icon: Percent },
  { id: 'igtf', label: 'Súper', icon: ShoppingCart },
];
const comparatorModes = ['discount', 'igtf'] as const;
const activeMobileTab = ref<ToolTab>('converter');

/**
 * Handles selecting a rate from a dashboard card.
 */
const handleSelectRate = (key: RateKey) => {
  selectedRateKey.value = key;
  activeMobileTab.value = 'converter';
  if (converterRef.value) {
    converterRef.value.selectRate(key);
  }
};
</script>
