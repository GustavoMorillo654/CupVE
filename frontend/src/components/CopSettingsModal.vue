<template>
  <Teleport to="body">
    <Transition name="modal" :duration="{ enter: 280, leave: 200 }">
      <div
        v-if="open"
        class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 bg-slate-950/60"
        @click.self="$emit('close')"
        @keydown.tab="trapFocus"
      >
        <form
          ref="dialogRef"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cop-settings-title"
          class="comic-panel modal-sheet w-full max-w-md max-h-full !overflow-y-auto p-4 sm:p-6 flex flex-col gap-4"
          @submit.prevent="save"
        >
          <div class="flex items-start justify-between gap-3">
            <div>
              <h2 id="cop-settings-title" class="text-lg font-black text-slate-900 dark:text-white">
                Tasas de pesos colombianos
              </h2>
              <p class="text-sm font-semibold text-slate-600 dark:text-slate-400">
                Escribe las tasas que te dan en la calle. Se guardan en este dispositivo.
              </p>
            </div>
            <button
              type="button"
              class="comic-button min-h-11 min-w-11 flex items-center justify-center bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              aria-label="Cerrar"
              @click="$emit('close')"
            >
              <X class="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div v-for="field in fields" :key="field.id" class="flex flex-col gap-1.5">
            <label :for="field.id" class="text-sm font-bold text-slate-700 dark:text-slate-300">
              {{ field.label }}
            </label>
            <div class="relative">
              <AmountInput
                :id="field.id"
                v-model="field.model.value"
                :decimals="field.decimals"
                :placeholder="field.placeholder"
                class="comic-input w-full min-h-[3.25rem] pl-3.5 pr-16 text-xl text-slate-900"
              />
              <span class="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-sm font-black text-slate-600 dark:text-slate-400">
                COP
              </span>
            </div>
            <p class="text-xs font-semibold text-slate-600 dark:text-slate-400">
              Automática: {{ field.placeholder }} COP. Déjalo vacío para usarla.
            </p>
          </div>

          <div class="flex flex-wrap gap-2 justify-end">
            <button
              type="button"
              class="comic-button min-h-11 px-4 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              @click="reset"
            >
              Usar automáticas
            </button>
            <button type="submit" class="comic-button min-h-11 px-4 text-sm bg-emerald-400 text-slate-950">
              Guardar
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import type { RateItem } from '../types/rates';
import { useCopRates } from '../composables/useCopRates';
import { formatNumber } from '../utils/format';
import AmountInput from './AmountInput.vue';

const props = defineProps<{
  open: boolean;
  /** Automatic Cúcuta rate from the server, shown as the default. */
  automatic: RateItem | null;
}>();
const emit = defineEmits<{
  (e: 'close'): void;
}>();

const { manualCop, saveManualCop } = useCopRates();

const copPerUsd = ref<string>('');
const copPerVes = ref<string>('');
const dialogRef = ref<HTMLElement | null>(null);

const fields = computed(() => [
  {
    id: 'cop-per-usd',
    label: 'Pesos por 1 dólar',
    model: copPerUsd,
    decimals: 2,
    placeholder: formatNumber(props.automatic?.sell || 0, 0, 2),
  },
  {
    id: 'cop-per-ves',
    label: 'Pesos por 1 bolívar',
    model: copPerVes,
    decimals: 4,
    placeholder: formatNumber(props.automatic?.buy || 0, 2, 4),
  },
]);

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) return;
    copPerUsd.value = manualCop.value.copPerUsd?.toString() ?? '';
    copPerVes.value = manualCop.value.copPerVes?.toString() ?? '';
    opener = document.activeElement as HTMLElement | null;
    await nextTick();
    dialogRef.value?.querySelector<HTMLInputElement>('input')?.focus();
  }
);

// Element that opened the dialog, to give the focus back on close.
let opener: HTMLElement | null = null;
watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      document.addEventListener('keydown', closeOnEscape);
    } else {
      document.removeEventListener('keydown', closeOnEscape);
      opener?.focus();
    }
  }
);
onBeforeUnmount(() => document.removeEventListener('keydown', closeOnEscape));

const closeOnEscape = (event: KeyboardEvent): void => {
  if (event.key === 'Escape') emit('close');
};

/** Keeps Tab inside the dialog. */
const trapFocus = (event: KeyboardEvent): void => {
  const focusable = dialogRef.value?.querySelectorAll<HTMLElement>('button, input');
  if (!focusable?.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
};

const save = (): void => {
  saveManualCop({
    copPerUsd: parseFloat(copPerUsd.value) || null,
    copPerVes: parseFloat(copPerVes.value) || null,
  });
  emit('close');
};

const reset = (): void => {
  saveManualCop({ copPerUsd: null, copPerVes: null });
  emit('close');
};
</script>
