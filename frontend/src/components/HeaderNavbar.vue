<template>
  <header class="w-full sticky top-0 z-30 pb-2 sm:pb-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] sm:pt-[max(0.625rem,env(safe-area-inset-top))] bg-white/90 dark:bg-slate-950/85 backdrop-blur-md border-b-2 border-slate-900 dark:border-slate-500 transition-colors duration-200">
    <div class="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
      <!-- Brand Logo & Live Status -->
      <BrandLogo>
        <template #status>
          <p
            class="max-w-full text-xs font-semibold flex items-center gap-1.5 leading-tight"
            :class="isStale ? 'text-amber-800 dark:text-amber-300' : 'text-slate-600 dark:text-slate-400'"
          >
            <span class="relative flex h-2 w-2 flex-shrink-0" aria-hidden="true">
              <span
                class="status-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                :class="isStale ? 'bg-amber-400' : 'bg-emerald-400'"
              ></span>
              <span
                class="relative inline-flex rounded-full h-2 w-2"
                :class="isStale ? 'bg-amber-500' : 'bg-emerald-500'"
              ></span>
            </span>
            <span class="truncate">{{ statusText }}</span>
            <span class="md:hidden font-mono font-bold tabular-nums opacity-80 flex-shrink-0">
              · {{ formattedCountdown }}
            </span>
          </p>
        </template>
      </BrandLogo>

      <!-- Controls: Refresh Timer Chip & Action Buttons -->
      <div class="flex items-center gap-2 sm:gap-2.5 flex-shrink-0">
        <div
          class="hidden md:flex items-center gap-2 min-h-11 px-3 rounded-xl border-2 border-slate-900/15 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/80 text-xs font-semibold text-slate-600 dark:text-slate-300"
        >
          <Clock class="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 flex-shrink-0" aria-hidden="true" />
          <span>Próxima actualización</span>
          <span class="font-mono font-bold tabular-nums text-slate-900 dark:text-white">{{ formattedCountdown }}</span>
        </div>

        <button
          type="button"
          @click="$emit('refresh')"
          :disabled="isRefreshing"
          class="comic-button min-h-11 min-w-11 px-3 bg-white dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center gap-1.5 text-sm disabled:opacity-60"
          aria-label="Actualizar tasas ahora"
        >
          <RefreshCw
            class="w-4 h-4"
            :class="{ 'animate-spin text-emerald-600 dark:text-emerald-400': isRefreshing }"
            aria-hidden="true"
          />
          <span class="hidden sm:inline">{{ isRefreshing ? 'Actualizando…' : 'Actualizar' }}</span>
        </button>

        <button
          type="button"
          @click="toggleTheme"
          class="comic-button min-h-11 min-w-11 flex items-center justify-center bg-yellow-300 dark:bg-slate-800 text-slate-950 dark:text-amber-300 hover:bg-yellow-200 dark:hover:bg-slate-700"
          :aria-label="isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        >
          <Transition name="badge-pop" mode="out-in">
            <Sun v-if="isDark" class="w-5 h-5" aria-hidden="true" />
            <Moon v-else class="w-5 h-5" aria-hidden="true" />
          </Transition>
        </button>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { RefreshCw, Clock, Sun, Moon } from 'lucide-vue-next';
import { useTheme } from '../composables/useTheme';
import BrandLogo from './BrandLogo.vue';

interface Props {
  isRefreshing: boolean;
  secondsUntilRefresh: number;
  statusText: string;
  isStale: boolean;
}

const props = defineProps<Props>();
defineEmits<{
  (e: 'refresh'): void;
}>();

const { isDark, toggleTheme } = useTheme();

/**
 * Format seconds countdown into MM:SS format.
 */
const formattedCountdown = computed(() => {
  const mins = Math.floor(props.secondsUntilRefresh / 60);
  const secs = props.secondsUntilRefresh % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
});
</script>
