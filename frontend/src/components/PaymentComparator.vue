<template>
  <section
    class="flex-1 flex flex-col"
    :class="isDiscount ? 'gap-4' : 'gap-3'"
    :aria-labelledby="`${mode}-title`"
  >
    <!-- Header -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 :id="`${mode}-title`" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
          {{ isDiscount ? 'Descuento real' : 'Supermercado con IGTF' }}
        </h2>
        <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">
          {{
            isDiscount
              ? 'Compara el descuento por pagar en divisas con pagar en bolívares desde USDT'
              : 'En efectivo pagas 3 % de IGTF. Compara con pagar en bolívares desde USDT'
          }}
        </p>
      </div>
      <CopyButton
        :copied="hasCopied"
        :disabled="!hasPrice"
        class="disabled:opacity-50 disabled:cursor-not-allowed"
        @click="copyComparison"
        label="Copiar comparación"
      />
    </div>

    <div class="grid gap-2.5 sm:gap-3" :class="isDiscount ? 'grid-cols-2' : 'grid-cols-1'">
      <!-- Price at the BCV rate -->
      <div class="flex flex-col gap-1.5">
        <label :for="`${mode}-price`" class="text-sm font-bold text-slate-700 dark:text-slate-300">
          Precio a tasa BCV
        </label>
        <div class="relative">
          <AmountInput
            :id="`${mode}-price`"
            v-model="priceInput"
            placeholder="100"
            class="comic-input w-full min-h-[3.25rem] pl-3.5 pr-14 text-xl text-slate-900"
          />
          <span class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-sm font-black text-slate-600 dark:text-slate-400">
            USD
          </span>
        </div>
      </div>

      <!-- Announced discount -->
      <div v-if="isDiscount" class="flex flex-col gap-1.5">
        <label for="discount-percent" class="text-sm font-bold text-slate-700 dark:text-slate-300">
          Descuento en divisas
        </label>
        <div class="relative">
          <AmountInput
            id="discount-percent"
            v-model="discountInput"
            :decimals="1"
            placeholder="0"
            class="comic-input w-full min-h-[3.25rem] pl-3.5 pr-10 text-xl text-slate-900"
          />
          <span class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-sm font-black text-slate-600 dark:text-slate-400">
            %
          </span>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2" role="group" :aria-label="isDiscount ? 'Descuentos rápidos' : 'Precios rápidos'">
      <button
        v-for="preset in presets"
        :key="preset"
        @click="applyPreset(preset)"
        type="button"
        :aria-pressed="presetModel === preset.toString()"
        class="comic-button min-h-11 min-w-[3.25rem] px-2 sm:px-3 text-sm font-bold whitespace-nowrap flex-1"
        :class="
          presetModel === preset.toString()
            ? 'bg-emerald-400 text-slate-950'
            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
        "
      >
        {{ isDiscount ? `${preset} %` : `$${preset}` }}
      </button>
    </div>

    <label
      v-if="isDiscount"
      class="flex items-center gap-2.5 min-h-11 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer"
    >
      <input v-model="discountHasIgtf" type="checkbox" class="w-5 h-5 accent-emerald-600" />
      La tienda cobra 3 % de IGTF en divisas
    </label>

    <!-- Cash vs bolívares bought with USDT, both in dollars -->
    <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
      <div
        class="comic-box p-3 flex flex-col gap-1 transition-colors duration-300"
        :class="winner === 'cash' ? betterClass : 'bg-slate-50 dark:bg-slate-950/60'"
      >
        <div class="flex items-center justify-between gap-2 min-h-6">
          <span class="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">En divisas</span>
          <Transition name="badge-pop">
            <span v-if="winner === 'cash'" class="comic-badge bg-emerald-400 text-slate-950 !px-1.5">Mejor</span>
          </Transition>
        </div>
        <div class="text-xl sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
          $<AnimatedNumber :value="cashCost" />
        </div>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
          {{ cashDetail }}
        </span>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
          En pesos: COP <AnimatedNumber :value="cashCostCop" :decimals="0" />
        </span>
      </div>

      <div
        class="comic-box p-3 flex flex-col gap-1 transition-colors duration-300"
        :class="winner === 'ves' ? betterClass : 'bg-slate-50 dark:bg-slate-950/60'"
      >
        <div class="flex items-center justify-between gap-2 min-h-6">
          <span class="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">En bolívares</span>
          <Transition name="badge-pop">
            <span v-if="winner === 'ves'" class="comic-badge bg-emerald-400 text-slate-950 !px-1.5">Mejor</span>
          </Transition>
        </div>
        <div class="text-xl sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
          <AnimatedNumber :value="usdtCost" /> ₮
        </div>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Pagas Bs. <AnimatedNumber :value="vesToPay" />
        </span>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Vendiendo USDT a Bs. {{ formatNumber(usdtRate) }}
        </span>
      </div>
    </div>

    <!-- Payment breakdown for Supermarket IGTF mode -->
    <div v-if="!isDiscount" class="comic-box p-2.5 sm:p-3 bg-slate-50 dark:bg-slate-950/60">
      <h3 class="text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400 mb-1">
        Desglose del pago
      </h3>
      <ul class="space-y-1 text-sm">
        <li class="flex items-baseline justify-between gap-3">
          <span class="font-semibold text-slate-700 dark:text-slate-300">
            Subtotal BCV (Bs. {{ formatNumber(bcvRate) }})
          </span>
          <span class="font-mono font-bold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
            Bs. <AnimatedNumber :value="vesToPay" />
          </span>
        </li>
        <li class="flex items-baseline justify-between gap-3">
          <span class="font-semibold text-slate-700 dark:text-slate-300">Recargo IGTF en efectivo (3 %)</span>
          <span class="font-mono font-bold tabular-nums whitespace-nowrap text-amber-700 dark:text-amber-300">
            +$<AnimatedNumber :value="igtfAmount" />
          </span>
        </li>
      </ul>
    </div>

    <!-- Verdict -->
    <div
      class="comic-box p-3 text-slate-950 transition-colors duration-300"
      :class="
        isDiscount && winner === 'ves' && discountPercent > 0
          ? 'bg-amber-200 dark:bg-amber-300'
          : 'bg-emerald-100 dark:bg-emerald-950/70 dark:text-emerald-50 dark:!border-emerald-500'
      "
      aria-live="polite"
    >
      <div class="flex items-center gap-1.5 font-black text-sm">
        <Sparkles class="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span>{{ verdictTitle }}</span>
      </div>
      <p v-if="verdictDetail" class="text-sm font-semibold leading-snug mt-0.5">{{ verdictDetail }}</p>
      <p v-if="hasPrice && isDiscount" class="text-sm font-semibold leading-snug mt-0.5">
        El descuento conviene solo si pasa de {{ formatNumber(breakEvenDiscount, 2) }} %.
      </p>
      <p v-else-if="hasPrice && !isDiscount && breakEvenUsdt > 0" class="text-sm font-semibold leading-snug mt-0.5">
        En efectivo solo conviene si el USDT baja de Bs. {{ formatNumber(breakEvenUsdt) }}.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { Sparkles } from 'lucide-vue-next';
import type { RatesResponse } from '../types/rates';
import { formatNumber, copyText } from '../utils/format';
import { calculateComparison } from '../utils/comparator';
import AmountInput from './AmountInput.vue';
import AnimatedNumber from './AnimatedNumber.vue';
import CopyButton from './CopyButton.vue';

interface Props {
  rates: RatesResponse | null;
  /** 'discount': store discount for paying in foreign cash. 'igtf': supermarket charging IGTF on cash. */
  mode: 'discount' | 'igtf';
}

const props = defineProps<Props>();

const isDiscount = computed<boolean>(() => props.mode === 'discount');

const priceInput = ref<string>(props.mode === 'discount' ? '32' : '100');
const discountInput = ref<string>('20');
const discountHasIgtf = ref<boolean>(false);
const hasCopied = ref<boolean>(false);

// The discount cannot exceed the whole price.
watch(discountInput, (value) => {
  if (parseFloat(value) > 100) discountInput.value = '100';
});

const price = computed<number>(() => Math.max(0, parseFloat(priceInput.value) || 0));
const hasPrice = computed<boolean>(() => price.value > 0);
const discountPercent = computed<number>(() =>
  isDiscount.value ? Math.min(100, Math.max(0, parseFloat(discountInput.value) || 0)) : 0
);
const applyIgtf = computed<boolean>(() => !isDiscount.value || discountHasIgtf.value);

const bcvRate = computed<number>(() => props.rates?.bcvUsd.rate || 0);
const usdtRate = computed<number>(() => props.rates?.binanceUsdt.rate || 0);
const copPerUsd = computed<number>(() => props.rates?.cucutaCop.sell || 0);

const presets = computed<number[]>(() => (isDiscount.value ? [5, 10, 15, 20, 30] : [20, 50, 100, 150, 200]));
const presetModel = computed<string>(() => (isDiscount.value ? discountInput.value : priceInput.value));
const applyPreset = (preset: number): void => {
  if (isDiscount.value) discountInput.value = preset.toString();
  else priceInput.value = preset.toString();
};

const metrics = computed(() =>
  calculateComparison({
    price: price.value,
    bcvRate: bcvRate.value,
    usdtRate: usdtRate.value,
    copPerUsd: copPerUsd.value,
    discountPercent: discountPercent.value,
    applyIgtf: applyIgtf.value,
  })
);

const igtf = computed<number>(() => metrics.value.igtfRate);
const cashCost = computed<number>(() => metrics.value.cashCost);
const cashCostCop = computed<number>(() => metrics.value.cashCostCop);
const vesToPay = computed<number>(() => metrics.value.vesToPay);
const usdtCost = computed<number>(() => metrics.value.usdtCost);
const winner = computed<'cash' | 'ves' | null>(() => metrics.value.winner);
const savingsAmount = computed<number>(() => metrics.value.savingsAmount);
const igtfAmount = computed<number>(() => metrics.value.igtfAmount);
const savingsPercent = computed<number>(() => metrics.value.savingsPercent);
const breakEvenDiscount = computed<number>(() => metrics.value.breakEvenDiscount);
const breakEvenUsdt = computed<number>(() => metrics.value.breakEvenUsdt);

const cashDetail = computed<string>(() => {
  const parts: string[] = [];
  if (discountPercent.value > 0) parts.push(`−${formatNumber(discountPercent.value, 0, 1)} %`);
  if (igtf.value > 0) parts.push('+3 % IGTF');
  return parts.length ? `Precio ${parts.join(' ')}` : 'Precio completo';
});

const verdictTitle = computed<string>(() => {
  if (!winner.value) return 'Escribe un precio para comparar';
  if (winner.value === 'ves') {
    return isDiscount.value && discountPercent.value > 0
      ? 'El descuento no es real: paga en bolívares'
      : 'Conviene pagar en bolívares';
  }
  return isDiscount.value
    ? `Descuento real: ${formatNumber(savingsPercent.value, 1)} %. Paga en divisas`
    : 'Conviene pagar en divisas';
});

const verdictDetail = computed<string>(() => {
  if (!winner.value) return '';
  const amount = `$${formatNumber(savingsAmount.value)}`;
  const percent = `${formatNumber(savingsPercent.value, 1)} %`;
  if (winner.value === 'ves') {
    return `Cambiando USDT a bolívares gastas ${amount} menos (${percent}) que en divisas.`;
  }
  return `En divisas gastas ${amount} menos (${percent}) que cambiando USDT a bolívares.`;
});

const betterClass = 'bg-emerald-100 !border-emerald-700 dark:bg-emerald-950/70 dark:!border-emerald-400';

/**
 * Copy comparison breakdown to clipboard.
 */
const copyComparison = async (): Promise<void> => {
  if (!hasPrice.value) return;
  const lines = [
    `CupVE - ${isDiscount.value ? 'Descuento real' : 'Supermercado con IGTF'}`,
    `• Precio: $${formatNumber(price.value)} a tasa BCV (Bs. ${formatNumber(bcvRate.value)})`,
    `• En divisas: $${formatNumber(cashCost.value)} (${cashDetail.value}) · COP ${formatNumber(cashCostCop.value, 0)}`,
    `• En bolívares: Bs. ${formatNumber(vesToPay.value)} = ${formatNumber(usdtCost.value)} USDT (a Bs. ${formatNumber(usdtRate.value)})`,
    `• ${verdictTitle.value}. ${verdictDetail.value}`,
  ];
  if (isDiscount.value) {
    lines.push(`• El descuento conviene solo si pasa de ${formatNumber(breakEvenDiscount.value, 2)} %.`);
  }

  try {
    await copyText(lines.join('\n'));
    hasCopied.value = true;
    setTimeout(() => {
      hasCopied.value = false;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy comparison:', err);
  }
};
</script>
