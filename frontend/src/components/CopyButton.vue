<template>
  <button
    type="button"
    @click="triggerHaptic('light')"
    class="comic-button min-h-11 px-3 text-sm flex items-center gap-1.5 flex-shrink-0 text-slate-950"
    :class="copied ? 'bg-emerald-400 copy-pop' : 'bg-yellow-300 hover:bg-yellow-200'"
    :aria-label="label"
  >
    <Transition name="badge-pop" mode="out-in">
      <Check v-if="copied" class="w-4 h-4" stroke-width="3" aria-hidden="true" />
      <Copy v-else class="w-4 h-4" aria-hidden="true" />
    </Transition>
    <span aria-live="polite">{{ copied ? '¡Copiado!' : 'Copiar' }}</span>
  </button>
</template>

<script setup lang="ts">
import { Check, Copy } from 'lucide-vue-next';
import { triggerHaptic } from '../utils/native';

defineProps<{
  copied: boolean;
  label: string;
}>();
</script>
