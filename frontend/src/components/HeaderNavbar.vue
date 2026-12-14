<template>
  <header class="w-full sticky top-0 z-30 px-3 sm:px-4 py-2 sm:py-2.5 bg-white dark:bg-slate-950 border-b-2 border-slate-900 dark:border-slate-500">
    <div class="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
      <!-- Logo and App Title -->
      <div class="flex items-center gap-2 sm:gap-3 min-w-0">
        <img
          src="/logo.webp"
          alt=""
          width="44"
          height="44"
          class="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border-2 border-slate-900 dark:border-slate-500 flex-shrink-0 bg-slate-950"
        />
        <div class="min-w-0">
          <h1 class="text-lg sm:text-xl leading-tight font-black text-slate-900 dark:text-white tracking-tight">
            Cup<span class="text-emerald-700 dark:text-emerald-400">VE</span>
          </h1>
          <p
            class="text-xs font-semibold flex items-center gap-1.5"
            :class="isStale ? 'text-amber-800 dark:text-amber-300' : 'text-slate-600 dark:text-slate-400'"
          >
            <span
              class="w-2 h-2 rounded-full flex-shrink-0"
              :class="isStale ? 'bg-amber-500' : 'bg-emerald-500'"
              aria-hidden="true"
            ></span>
            <span class="truncate">{{ statusText }}</span>
          </p>
        </div>
      </div>

      <!-- Controls: Refresh Timer & Theme Switcher -->
      <div class="flex items-center gap-2 sm:gap-3 flex-shrink-0">
        <div class="hidden md:flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
          <Clock class="w-3.5 h-3.5" aria-hidden="true" />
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
          <span class="hidden sm:inline">Actualizar</span>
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
