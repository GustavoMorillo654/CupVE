<template>
  <button
    type="button"
    @click="$emit('select')"
    :aria-pressed="isActive"
    :aria-label="ariaLabel"
    class="comic-panel pop-in group w-full p-3 sm:p-4 xl:p-5 text-left flex flex-col gap-2 sm:gap-3 xl:gap-4 sm:hover:-translate-x-0.5 sm:hover:-translate-y-0.5 sm:hover:shadow-[7px_7px_0px_0px_rgba(15,23,42,1)] sm:dark:hover:shadow-[7px_7px_0px_0px_rgba(52,211,153,0.5)] active:translate-x-[1px] active:translate-y-[1px] sm:active:translate-x-[2px] sm:active:translate-y-[2px]"
    :class="{
      '!border-emerald-600 !shadow-[4px_4px_0px_0px_rgba(5,150,105,1)] sm:!shadow-[6px_6px_0px_0px_rgba(5,150,105,1)] dark:!border-emerald-400 dark:!shadow-[4px_4px_0px_0px_rgba(52,211,153,0.8)] sm:dark:!shadow-[6px_6px_0px_0px_rgba(52,211,153,0.8)] -translate-x-0.5 -translate-y-0.5': isActive,
    }"
    :style="{ '--i': index }"
  >
    <span v-if="flash" :key="flashKey" class="flash-overlay" :class="flash === 'up' ? 'flash-up' : 'flash-down'" aria-hidden="true"></span>

    <!-- Currency chip, name and active marker -->
    <span class="flex items-center gap-2 sm:gap-3 min-w-0">
      <span
        class="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl flex items-center justify-center font-black text-xs sm:text-sm border-2 border-slate-900 flex-shrink-0 text-slate-950"
        :class="symbolClass"
        aria-hidden="true"
      >
        {{ rateItem.symbol === 'COP' ? '$' : rateItem.symbol }}
      </span>
      <span class="min-w-0 flex-1">
        <span class="block font-black text-sm sm:text-base xl:text-lg leading-tight text-slate-900 dark:text-white">
          {{ rateItem.name }}
        </span>
        <span class="block text-xs xl:text-sm font-semibold text-slate-600 dark:text-slate-400">
          {{ subtitle }}
        </span>
      </span>
      <Transition name="badge-pop">
        <span
          v-if="isActive"
          class="comic-badge bg-emerald-400 text-slate-950 flex-shrink-0 !px-1.5 sm:!px-2 self-start"
        >
          <Check class="w-3.5 h-3.5" stroke-width="3.5" aria-hidden="true" />
        </span>
      </Transition>
    </span>

    <!-- Price -->
    <span class="block">
      <span class="flex items-baseline gap-1.5">
        <span class="text-xs sm:text-sm font-black text-slate-600 dark:text-slate-400">{{ pricePrefix }}</span>
        <AnimatedNumber
          :value="priceValue"
          :maxDecimals="cardType === 'cucuta_cop' ? 4 : undefined"
          class="text-[1.375rem] sm:text-3xl xl:text-4xl leading-none font-black tracking-tight text-slate-900 dark:text-white font-mono tabular-nums"
        />
        <span v-if="cardType === 'cucuta_cop'" class="text-xs sm:text-sm font-black whitespace-nowrap text-slate-600 dark:text-slate-400">por Bs.</span>
        <Transition name="badge-pop">
          <component
            :is="flash === 'up' ? ArrowUp : ArrowDown"
            v-if="flash"
            class="w-4 h-4 self-center"
            :class="flash === 'up' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
            aria-hidden="true"
          />
        </Transition>
      </span>
      <span class="block mt-1 xl:mt-2 text-xs xl:text-sm font-semibold text-slate-600 dark:text-slate-400">
        {{ detail }}
      </span>
    </span>

    <!-- Freshness -->
    <span class="flex items-center gap-1.5 pt-2 xl:pt-3 border-t border-slate-900/15 dark:border-white/15 text-xs xl:text-sm font-semibold mt-auto"
      :class="rateItem.isFallback ? 'text-amber-800 dark:text-amber-300' : 'text-slate-600 dark:text-slate-400'"
    >
      <component :is="rateItem.isFallback ? AlertTriangle : Clock" class="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />
      <span>{{ freshness }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { Clock, Check, ArrowUp, ArrowDown, AlertTriangle } from 'lucide-vue-next';
import type { RateItem, RateKey } from '../types/rates';
import AnimatedNumber from './AnimatedNumber.vue';
import { formatNumber, timeAgo } from '../utils/format';

interface Props {
  rateItem: RateItem;
  isActive: boolean;
  cardType: RateKey;
  index: number;
  now: number;
}

const props = defineProps<Props>();
defineEmits<{
  (e: 'select'): void;
}>();

const isBcv = computed(() => props.cardType === 'bcv_usd' || props.cardType === 'bcv_eur');

// Cúcuta is quoted the way it is traded at the border: pesos per bolívar.
const priceValue = computed<number>(() =>
  props.cardType === 'cucuta_cop' ? props.rateItem.buy || 0 : props.rateItem.rate
);
const pricePrefix = computed<string>(() => (props.cardType === 'cucuta_cop' ? 'COP' : 'Bs.'));

const subtitle = computed<string>(() => {
  switch (props.cardType) {
    case 'binance_usdt':
      return 'Promedio P2P';
    case 'cucuta_cop':
      return props.rateItem.isManual ? 'Tasa manual' : 'Frontera';
    default:
      return 'Tasa oficial';
  }
});

const detail = computed<string>(() => {
  const item = props.rateItem;
  switch (props.cardType) {
    case 'binance_usdt':
      return `Compra ${formatNumber(item.buy || 0)} · Venta ${formatNumber(item.sell || 0)}`;
    case 'cucuta_cop':
      return `1 USD ≈ ${formatNumber(item.sell || 0, 0, 2)} COP`;
    default:
      return `por 1 ${item.currency}`;
  }
});

const freshness = computed<string>(() => {
  const item = props.rateItem;
  if (item.isManual) return 'Fijada por ti';
  if (item.isFallback) return 'Dato anterior, fuente sin respuesta';
  if (!item.lastUpdated) return 'Reciente';
  if (isBcv.value) {
    const date = new Date(item.lastUpdated);
    if (Number.isNaN(date.getTime())) return item.lastUpdated;
    return `Vigente desde el ${new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short' }).format(date)}`;
  }
  const ago = timeAgo(item.lastUpdated, props.now);
  return ago === 'ahora' ? 'Actualizado ahora' : `Actualizado ${ago}`;
});

const ariaLabel = computed<string>(
  () =>
    `${props.rateItem.name}: ${pricePrefix.value} ${formatNumber(priceValue.value, 2, props.cardType === 'cucuta_cop' ? 4 : 2)}${
      props.cardType === 'cucuta_cop' ? ' por bolívar' : ''
    }. ${freshness.value}. Usar en el conversor`
);

// Brief green/red flash when the rate moves.
const flash = ref<'up' | 'down' | null>(null);
const flashKey = ref<number>(0);
let flashTimeout: number | undefined;
watch(priceValue, (current, previous) => {
  if (!previous || current === previous) return;
  flash.value = current > previous ? 'up' : 'down';
  flashKey.value += 1;
  clearTimeout(flashTimeout);
  flashTimeout = window.setTimeout(() => (flash.value = null), 1600);
});

/**
 * One fixed colour per currency.
 */
const symbolClass = computed(() => {
  switch (props.cardType) {
    case 'bcv_usd':
      return 'bg-emerald-300';
    case 'bcv_eur':
      return 'bg-sky-300';
    case 'binance_usdt':
      return 'bg-teal-300';
    default:
      return 'bg-violet-300';
  }
});
</script>
