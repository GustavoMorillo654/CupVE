<template>
  <section
    class="comic-panel pop-in min-w-0 flex flex-col"
    style="--i: 2"
    aria-label="Herramientas de cálculo"
  >
    <!-- Cabecera unificada con píldora deslizante sobre los 3 botones -->
    <div class="px-3 py-2.5 sm:px-4 sm:py-3 lg:px-6 lg:py-3 border-b-2 border-slate-900 dark:border-slate-500">
      <div class="relative grid grid-cols-3 items-center" role="tablist" aria-label="Herramientas">
        <span
          aria-hidden="true"
          class="pointer-events-none absolute inset-y-0 left-0 w-1/3 rounded-lg bg-emerald-400 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          :style="{ transform: `translateX(${activeTabIndex * 100}%)` }"
        ></span>
        <button
          v-for="tab in tabs"
          :key="tab.id"
          :id="`tab-${tab.id}`"
          type="button"
          role="tab"
          :aria-selected="modelValue === tab.id"
          :aria-controls="`${tab.id}-section`"
          @click="handleTabClick(tab.id)"
          class="relative z-10 segmented-item"
          :class="
            modelValue === tab.id
              ? '!text-slate-950'
              : 'hover:text-slate-950 dark:hover:text-white'
          "
        >
          <component :is="tab.icon" class="w-4 h-4 flex-shrink-0" aria-hidden="true" />
          <span>{{ tab.label }}</span>
        </button>
      </div>
    </div>

    <!-- Cuerpo de la herramienta activa con transición y caché de estado -->
    <div class="p-4 sm:p-6 flex-1 flex flex-col">
      <Transition name="tab-fade" mode="out-in">
        <KeepAlive>
          <CurrencyConverter
            v-if="modelValue === 'converter'"
            id="converter-section"
            key="converter"
            ref="converterRef"
            role="tabpanel"
            :rates="rates"
            @rateChange="$emit('rateChange', $event)"
            @configureCop="$emit('configureCop')"
          />
          <PaymentComparator
            v-else-if="modelValue === 'discount'"
            id="discount-section"
            key="discount"
            role="tabpanel"
            :rates="rates"
            mode="discount"
          />
          <PaymentComparator
            v-else
            id="igtf-section"
            key="igtf"
            role="tabpanel"
            :rates="rates"
            mode="igtf"
          />
        </KeepAlive>
      </Transition>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { ArrowLeftRight, Percent, ShoppingCart } from 'lucide-vue-next';
import CurrencyConverter from './CurrencyConverter.vue';
import PaymentComparator from './PaymentComparator.vue';
import { triggerHaptic } from '../utils/native';
import type { RatesResponse, RateKey } from '../types/rates';

export type ToolTab = 'converter' | 'discount' | 'igtf';

const props = defineProps<{
  modelValue: ToolTab;
  rates: RatesResponse | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', tab: ToolTab): void;
  (e: 'rateChange', key: RateKey): void;
  (e: 'configureCop'): void;
}>();

const handleTabClick = (tab: ToolTab): void => {
  void triggerHaptic('light');
  emit('update:modelValue', tab);
};

const tabs: { id: ToolTab; label: string; icon: typeof ArrowLeftRight }[] = [
  { id: 'converter', label: 'Conversor', icon: ArrowLeftRight },
  { id: 'discount', label: 'Descuento', icon: Percent },
  { id: 'igtf', label: 'Súper', icon: ShoppingCart },
];

const activeTabIndex = computed<number>(() => {
  const index = tabs.findIndex((t) => t.id === props.modelValue);
  return index >= 0 ? index : 0;
});

const converterRef = ref<InstanceType<typeof CurrencyConverter> | null>(null);
const pendingRateKey = ref<RateKey | null>(null);

watch(converterRef, (instance) => {
  if (instance && pendingRateKey.value) {
    instance.selectRate(pendingRateKey.value);
    pendingRateKey.value = null;
  }
});

const selectRate = (key: RateKey): void => {
  if (converterRef.value) {
    converterRef.value.selectRate(key);
    pendingRateKey.value = null;
  } else {
    pendingRateKey.value = key;
  }
};

defineExpose({
  selectRate,
});
</script>
