<template>
  <section class="comic-panel p-4 sm:p-6 h-full flex flex-col gap-4" aria-labelledby="comparator-title">
    <!-- Header -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="comparator-title" class="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
          ¿Cómo conviene pagar?
        </h2>
        <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">
          Precio en dólares a tasa BCV: efectivo o bolívares desde USDT
        </p>
      </div>
      <CopyButton
        :copied="hasCopied"
        :disabled="numericPrice <= 0"
        class="disabled:opacity-50 disabled:cursor-not-allowed"
        @click="copyComparison"
        label="Copiar comparación"
      />
    </div>

    <!-- Store Price Input -->
    <div class="flex flex-col gap-1.5">
      <label for="store-price" class="text-sm font-bold text-slate-700 dark:text-slate-300">
        Precio en la tienda
      </label>
      <div class="relative">
        <AmountInput
          id="store-price"
          v-model="storePriceInput"
          placeholder="100"
          class="comic-input w-full min-h-[3.25rem] pl-3.5 pr-16 text-xl text-slate-900"
        />
        <span class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-sm font-black text-slate-600 dark:text-slate-400">
          USD
        </span>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Precios rápidos">
      <button
        v-for="amt in [20, 50, 100, 150, 200]"
        :key="amt"
        @click="storePriceInput = amt.toString()"
        type="button"
        :aria-pressed="storePriceInput === amt.toString()"
        class="comic-button min-h-11 min-w-[3.25rem] px-3 text-sm font-bold flex-1 sm:flex-none"
        :class="
          storePriceInput === amt.toString()
            ? 'bg-emerald-400 text-slate-950'
            : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
        "
      >
        ${{ amt }}
      </button>
    </div>

    <!-- Efectivo vs bolívares comprados con USDT -->
    <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
      <div
        class="comic-box p-3 flex flex-col gap-1"
        :class="cashIsBetter && numericPrice > 0 ? betterClass : 'bg-slate-50 dark:bg-slate-950/60'"
      >
        <div class="flex items-center justify-between gap-2 min-h-6">
          <span class="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">En efectivo</span>
          <span v-if="cashIsBetter && numericPrice > 0" class="comic-badge bg-emerald-400 text-slate-950 !px-1.5">Mejor</span>
        </div>
        <div class="text-xl sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
          $<AnimatedNumber :value="numericPrice" :decimals="0" :maxDecimals="2" />
        </div>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">Entregas los billetes</span>
      </div>

      <div
        class="comic-box p-3 flex flex-col gap-1"
        :class="cashIsBetter ? 'bg-slate-50 dark:bg-slate-950/60' : betterClass"
      >
        <div class="flex items-center justify-between gap-2 min-h-6">
          <span class="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-300">Con USDT</span>
          <span v-if="!cashIsBetter" class="comic-badge bg-emerald-400 text-slate-950 !px-1.5">Mejor</span>
        </div>
        <div class="text-xl sm:text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
          <AnimatedNumber :value="realUsdtNeeded" /> ₮
        </div>
        <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
          Pagas Bs. <AnimatedNumber :value="totalVesToPay" />
        </span>
      </div>
    </div>

    <!-- Verdict -->
    <div class="comic-box p-3 sm:p-3.5 mt-auto bg-emerald-100 text-slate-950 dark:bg-emerald-950/70 dark:text-emerald-50 dark:!border-emerald-500" aria-live="polite">
      <div class="flex items-center gap-1.5 font-black text-sm">
        <Sparkles class="w-4 h-4 flex-shrink-0" aria-hidden="true" />
        <span>{{ verdictTitle }}</span>
      </div>
      <p v-if="!cashIsBetter" class="text-sm font-semibold leading-snug mt-0.5">
        Ahorras <span class="font-black">{{ formatNumber(savingsAmount) }} USDT</span>,
        un {{ formatNumber(savingsPercentage, 1) }} % menos que en efectivo.
      </p>
      <p v-else-if="numericPrice > 0" class="text-sm font-semibold leading-snug mt-0.5">
        Con las tasas actuales no hay ahorro al cambiar USDT a bolívares.
      </p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { Sparkles } from 'lucide-vue-next';
import type { RatesResponse } from '../types/rates';
import { formatNumber, copyText } from '../utils/format';
import AmountInput from './AmountInput.vue';
import AnimatedNumber from './AnimatedNumber.vue';
import CopyButton from './CopyButton.vue';

interface Props {
  rates: RatesResponse | null;
}

const props = defineProps<Props>();

const storePriceInput = ref<string>('100');
const hasCopied = ref<boolean>(false);

const numericPrice = computed<number>(() => {
  const val = parseFloat(storePriceInput.value);
  return isNaN(val) || val <= 0 ? 0 : val;
});

const bcvRate = computed<number>(() => {
  return props.rates?.bcvUsd.rate || 0;
});

const usdtRate = computed<number>(() => {
  return props.rates?.binanceUsdt.rate || 0;
});

/**
 * Amount in Bolivares to pay at the cash register (Precio * Tasa BCV).
 */
const totalVesToPay = computed<number>(() => {
  return numericPrice.value * bcvRate.value;
});

/**
 * Real amount in USDT needed to buy that amount of Bolivares on Binance (VES / Tasa USDT).
 */
const realUsdtNeeded = computed<number>(() => {
  if (usdtRate.value <= 0) return 0;
  return totalVesToPay.value / usdtRate.value;
});

/**
 * Difference in dollars between nominal price and real USDT cost.
 */
const savingsAmount = computed<number>(() => {
  const diff = numericPrice.value - realUsdtNeeded.value;
  return diff > 0 ? diff : 0;
});

/**
 * Percentage of savings compared to paying in direct cash.
 */
const savingsPercentage = computed<number>(() => {
  if (numericPrice.value <= 0) return 0;
  return (savingsAmount.value / numericPrice.value) * 100;
});

const cashIsBetter = computed<boolean>(() => savingsAmount.value <= 0);

const verdictTitle = computed<string>(() => {
  if (numericPrice.value <= 0) return 'Escribe un precio para comparar';
  return cashIsBetter.value ? 'Da igual o conviene el efectivo' : 'Conviene pagar en bolívares';
});

const betterClass =
  'bg-emerald-100 !border-emerald-700 dark:bg-emerald-950/70 dark:!border-emerald-400';

/**
 * Copy comparison breakdown to clipboard.
 */
const copyComparison = async (): Promise<void> => {
  if (numericPrice.value <= 0) return;
  const text =
`🛍️ CupVE - ¿Cómo Conviene Pagar?:
• Precio en tienda: $${formatNumber(numericPrice.value, 0, 2)} (Tasa BCV: Bs. ${formatNumber(bcvRate.value, 2)})
• Total en Bolívares: Bs. ${formatNumber(totalVesToPay.value, 2)}
• En USDT Binance: ${formatNumber(realUsdtNeeded.value, 2)} USDT (Tasa: Bs. ${formatNumber(usdtRate.value, 2)})
${cashIsBetter.value ? '💥 Veredicto: no hay ahorro al pagar en bolívares.' : `💥 Veredicto: ¡Paga en Bolívares! Ahorras ${formatNumber(savingsAmount.value, 2)} USDT (${formatNumber(savingsPercentage.value, 1)} % menos que pagar en efectivo).`}`;

  try {
    await copyText(text);
    hasCopied.value = true;
    setTimeout(() => {
      hasCopied.value = false;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy comparison:', err);
  }
};
</script>
