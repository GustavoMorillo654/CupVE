<template>
  <section class="flex-1 flex flex-col gap-4 lg:gap-5" aria-labelledby="converter-title">
    <!-- Header -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="converter-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
          Conversor
        </h2>
        <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">
          <span class="text-slate-900 dark:text-white font-bold">{{ activeRateOption?.label }}</span>
          · toca otra tarjeta para cambiar la tasa
        </p>
      </div>
      <CopyButton :copied="hasCopied" @click="copyResultToClipboard" label="Copiar conversión" />
    </div>

    <!-- Mode Switcher when Colombian Peso (COP) is active -->
    <Transition name="tab-fade">
      <div v-if="activeRateKey === 'cucuta_cop'" class="segmented" role="group" aria-label="Moneda de destino">
        <button
          type="button"
          @click="setCopTargetCurrency('VES')"
          :aria-pressed="copTargetCurrency === 'VES'"
          class="segmented-item"
          :class="{ '!bg-emerald-400 !text-slate-950': copTargetCurrency === 'VES' }"
        >
          Pesos ⇄ Bolívares
        </button>
        <button
          type="button"
          @click="setCopTargetCurrency('USD')"
          :aria-pressed="copTargetCurrency === 'USD'"
          class="segmented-item"
          :class="{ '!bg-emerald-400 !text-slate-950': copTargetCurrency === 'USD' }"
        >
          Pesos ⇄ Dólares
        </button>
        <button
          type="button"
          @click="$emit('configureCop')"
          class="segmented-item !flex-none !px-3"
          aria-label="Configurar tasas de pesos"
        >
          <Settings2 class="w-4 h-4" aria-hidden="true" />
          <span class="hidden sm:inline">Tasas</span>
        </button>
      </div>
    </Transition>

    <!-- Amount fields: they trade places when the direction is swapped -->
    <TransitionGroup
      tag="div"
      move-class="swap-move"
      class="grid grid-cols-1 sm:grid-cols-[1fr,auto,1fr] lg:grid-cols-1 xl:grid-cols-[1fr,auto,1fr] gap-2.5 sm:gap-3 items-end"
    >
      <template v-for="(field, position) in orderedFields" :key="field.id">
        <div class="flex flex-col gap-1.5" :class="position === 0 ? 'order-1' : 'order-3'">
          <label :for="`amount-${field.id}`" class="text-sm font-bold text-slate-700 dark:text-slate-300">
            {{ field.label }}
          </label>
          <div class="relative">
            <AmountInput
              :id="`amount-${field.id}`"
              :modelValue="field.value"
              :decimals="field.decimals"
              @update:modelValue="field.onChange"
              placeholder="0"
              class="comic-input w-full min-h-[3.25rem] pl-3.5 pr-16 text-xl"
              :class="position === 1 ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-900'"
            />
            <span class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-sm font-black text-slate-600 dark:text-slate-400">
              {{ field.code }}
            </span>
          </div>
        </div>
      </template>

      <button
        key="swap"
        type="button"
        @click="handleSwap"
        class="comic-button order-2 w-11 h-11 sm:mb-1 lg:mb-0 xl:mb-1 mx-auto bg-yellow-300 hover:bg-yellow-200 text-slate-950 flex items-center justify-center"
        aria-label="Invertir el orden de las monedas"
      >
        <ArrowLeftRight
          class="w-5 h-5 transition-transform duration-300"
          :style="{ transform: swapRotation }"
          aria-hidden="true"
        />
      </button>
    </TransitionGroup>

    <!-- Quick amounts -->
    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Montos rápidos">
      <button
        v-for="preset in activePresets"
        :key="preset"
        @click="applyPreset(preset)"
        type="button"
        :aria-pressed="foreignInput === preset.toString()"
        class="comic-button min-h-11 min-w-[3.25rem] px-3 text-sm font-bold flex-1"
        :class="
          foreignInput === preset.toString()
            ? 'bg-emerald-400 text-slate-950'
            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
        "
      >
        {{ formatPresetLabel(preset) }}
      </button>
    </div>

    <!-- Result, stated in full -->
    <div class="comic-box p-3.5 sm:p-4 bg-emerald-100 text-slate-950 dark:bg-emerald-950/70 dark:text-emerald-50 dark:!border-emerald-500" aria-live="polite">
      <p class="text-lg sm:text-xl font-black font-mono tabular-nums leading-snug">{{ resultText }}</p>
      <p class="text-sm font-semibold mt-0.5">Tasa aplicada: {{ appliedRateText }}</p>
    </div>

    <!-- Same amount at the other rates -->
    <div v-if="comparisonRows.length" class="comic-box p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-950/60">
      <h3 class="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-2">
        El mismo monto a otras tasas
      </h3>
      <Transition name="tab-fade" mode="out-in">
        <ul :key="activeRateKey" class="space-y-1.5">
          <li v-for="row in comparisonRows" :key="row.key" class="flex items-baseline justify-between gap-3 text-sm">
            <span class="font-semibold text-slate-700 dark:text-slate-300">{{ row.label }}</span>
            <span class="font-mono font-bold tabular-nums whitespace-nowrap" :class="row.toneClass || 'text-slate-900 dark:text-white'">
              {{ row.prefix }}<AnimatedNumber :value="row.value" :decimals="row.decimals ?? 2" />{{ row.suffix || '' }}
            </span>
          </li>
        </ul>
      </Transition>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, toRef, watch } from 'vue';
import { ArrowLeftRight, Settings2 } from 'lucide-vue-next';
import type { RatesResponse, RateKey } from '../types/rates';
import { useConverter } from '../composables/useConverter';
import { formatNumber } from '../utils/format';
import AmountInput from './AmountInput.vue';
import AnimatedNumber from './AnimatedNumber.vue';
import CopyButton from './CopyButton.vue';

interface Props {
  rates: RatesResponse | null;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'rateChange', key: RateKey): void;
  (e: 'configureCop'): void;
}>();
const ratesRef = toRef(props, 'rates');

// Initialize converter composable using reactive rates prop ref
const {
  activeRateKey,
  activeRateOption,
  foreignInput,
  vesInput,
  conversionDirection,
  copTargetCurrency,
  activePresets,
  hasCopied,
  handleForeignChange,
  handleVesChange,
  selectRate,
  setCopTargetCurrency,
  toggleDirection,
  applyPreset,
  copyResultToClipboard,
} = useConverter(ratesRef);

const isCop = computed<boolean>(() => activeRateKey.value === 'cucuta_cop');
const targetIsUsd = computed<boolean>(() => isCop.value && copTargetCurrency.value === 'USD');

const CURRENCY_NAMES: Record<string, string> = {
  USD: 'Dólares',
  EUR: 'Euros',
  USDT: 'Tether',
  COP: 'Pesos colombianos',
};

interface AmountField {
  id: 'foreign' | 'target';
  label: string;
  code: string;
  value: string;
  decimals: number;
  onChange: (value: string) => void;
}

const orderedFields = computed<AmountField[]>(() => {
  const code = activeRateOption.value?.currencyCode || 'USD';
  const foreign: AmountField = {
    id: 'foreign',
    label: CURRENCY_NAMES[code] || code,
    code,
    value: foreignInput.value,
    decimals: isCop.value ? 0 : 2,
    onChange: handleForeignChange,
  };
  const target: AmountField = {
    id: 'target',
    label: targetIsUsd.value ? 'Dólares' : 'Bolívares',
    code: targetIsUsd.value ? 'USD' : 'Bs.',
    value: vesInput.value,
    decimals: 2,
    onChange: handleVesChange,
  };
  return conversionDirection.value === 'FOREIGN_TO_VES' ? [foreign, target] : [target, foreign];
});

const swapTurns = ref<number>(0);
const swapRotation = computed<string | undefined>(() =>
  swapTurns.value ? `rotate(${swapTurns.value * 180}deg)` : undefined
);
const handleSwap = (): void => {
  swapTurns.value += 1;
  toggleDirection();
};

const foreignAmount = computed<number>(() => parseFloat(foreignInput.value) || 0);

interface ComparisonRow {
  key: string;
  label: string;
  prefix: string;
  value: number;
  suffix?: string;
  decimals?: number;
  toneClass?: string;
}

/** The typed amount compared against the remaining relevant rates. */
const comparisonRows = computed<ComparisonRow[]>(() => {
  const data = props.rates;
  if (!data) return [];

  const amount = foreignAmount.value;
  const bcvUsd = data.bcvUsd.rate;
  const bcvEur = data.bcvEur.rate;
  const usdt = data.binanceUsdt.rate;
  const gapBs = (usdt - bcvUsd) * amount;
  const gapPct = bcvUsd > 0 ? ((usdt - bcvUsd) / bcvUsd) * 100 : 0;
  const gapSign = gapBs >= 0 ? '+' : '−';
  const gapLabel = `${gapPct >= 0 ? '+' : ''}${formatNumber(gapPct, 1)} %`;

  if (activeRateKey.value === 'bcv_usd') {
    const rows: ComparisonRow[] = [
      { key: 'usdt', label: 'Binance USDT (Promedio)', prefix: 'Bs. ', value: amount * usdt },
      {
        key: 'gap',
        label: `Diferencia vs USDT (${gapLabel})`,
        prefix: `${gapSign}Bs. `,
        value: Math.abs(gapBs),
        toneClass: 'text-amber-700 dark:text-amber-300',
      },
    ];
    if (bcvEur > 0) {
      rows.push({
        key: 'eur_equiv',
        label: 'Equivalente a Euro BCV',
        prefix: '€',
        value: (amount * bcvUsd) / bcvEur,
      });
    }
    return rows;
  }

  if (activeRateKey.value === 'binance_usdt') {
    const rows: ComparisonRow[] = [
      { key: 'bcv', label: 'Dólar Oficial (BCV)', prefix: 'Bs. ', value: amount * bcvUsd },
      {
        key: 'gap',
        label: `Diferencia sobre BCV (${gapLabel})`,
        prefix: `${gapSign}Bs. `,
        value: Math.abs(gapBs),
        toneClass: 'text-emerald-700 dark:text-emerald-400',
      },
    ];
    const sell = data.binanceUsdt.sell;
    if (sell) {
      rows.push({
        key: 'usdt_sell',
        label: 'Binance Venta (P2P)',
        prefix: 'Bs. ',
        value: amount * sell,
      });
    }
    return rows;
  }

  if (activeRateKey.value === 'bcv_eur') {
    const vesTotal = amount * bcvEur;
    const rows: ComparisonRow[] = [];
    if (bcvUsd > 0) {
      rows.push({ key: 'usd_bcv', label: 'En Dólar Oficial (BCV)', prefix: '$', value: vesTotal / bcvUsd, suffix: ' USD' });
    }
    if (usdt > 0) {
      rows.push({ key: 'usdt', label: 'En Binance USDT', prefix: '', value: vesTotal / usdt, suffix: ' ₮' });
    }
    if (bcvUsd > 0 && usdt > 0) {
      rows.push({
        key: 'eur_usd_diff',
        label: 'Brecha en dólares (BCV − USDT)',
        prefix: '$',
        value: Math.max(0, vesTotal / bcvUsd - vesTotal / usdt),
        suffix: ' USD',
        toneClass: 'text-emerald-700 dark:text-emerald-400',
      });
    }
    return rows;
  }

  // cucuta_cop: show the complementary pair in VES / USD / USDT
  const copUsdRate = data.cucutaCop.sell || 3200;
  const copVesRate = data.cucutaCop.rate || 0;
  if (targetIsUsd.value) {
    const vesEquiv = amount * copVesRate;
    const usdAmount = copUsdRate > 0 ? amount / copUsdRate : 0;
    return [
      { key: 'ves_border', label: 'En Bolívares (Frontera)', prefix: 'Bs. ', value: vesEquiv },
      { key: 'bcv_ref', label: 'Esos USD a Dólar BCV', prefix: 'Bs. ', value: usdAmount * bcvUsd },
      { key: 'usdt_ref', label: 'Esos USD a Binance USDT', prefix: 'Bs. ', value: usdAmount * usdt },
    ];
  }

  const vesTotal = amount * copVesRate;
  const rows: ComparisonRow[] = [
    { key: 'usd_border', label: 'En Dólares (Frontera)', prefix: '$', value: copUsdRate > 0 ? amount / copUsdRate : 0, suffix: ' USD' },
  ];
  if (bcvUsd > 0) {
    rows.push({ key: 'bcv_ref', label: 'Esos Bs. a Dólar BCV', prefix: '$', value: vesTotal / bcvUsd, suffix: ' USD' });
  }
  if (usdt > 0) {
    rows.push({ key: 'usdt_ref', label: 'Esos Bs. a Binance USDT', prefix: '', value: vesTotal / usdt, suffix: ' ₮' });
  }
  return rows;
});

const appliedRateText = computed<string>(() => {
  const option = activeRateOption.value;
  if (!option) return '';
  if (targetIsUsd.value) {
    return `1 USD = ${formatNumber(option.sell || 3200, 0, 2)} COP`;
  }
  if (isCop.value) {
    return `1 Bs. = ${formatNumber(option.buy || 0, 2, 4)} COP`;
  }
  return `1 ${option.currencyCode} = Bs. ${formatNumber(option.rate)}`;
});

const resultText = computed<string>(() => {
  const option = activeRateOption.value;
  if (!option || !foreignInput.value || !vesInput.value) return 'Escribe un monto';
  const foreign = `${formatNumber(foreignAmount.value, 0, isCop.value ? 0 : 2)} ${option.currencyCode}`;
  const target = formatNumber(parseFloat(vesInput.value) || 0);
  return `${foreign} = ${targetIsUsd.value ? `${target} USD` : `Bs. ${target}`}`;
});

const formatPresetLabel = (preset: number): string => {
  if (isCop.value) {
    return `${preset / 1000} mil`;
  }
  return `${activeRateOption.value?.symbol || '$'}${preset}`;
};

// Keep parent synchronized whenever active rate changes
watch(
  activeRateKey,
  (newKey) => {
    emit('rateChange', newKey);
  },
  { immediate: true }
);

// Expose selectRate so parent can programmatically select rate on card click
defineExpose({
  selectRate,
  activeRateKey,
});
</script>
