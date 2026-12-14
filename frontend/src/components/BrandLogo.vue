<template>
  <div class="inline-flex items-center gap-2.5 sm:gap-3 min-w-0 select-none">
    <!-- Isotipo enmarcado con estilo cómic -->
    <span
      class="w-10 h-10 rounded-xl border-2 border-slate-900 dark:border-emerald-400/70 bg-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] dark:shadow-[2px_2px_0px_0px_rgba(52,211,153,0.4)] flex items-center justify-center flex-shrink-0 overflow-hidden"
      aria-hidden="true"
    >
      <img src="/favicon.svg?v=2" alt="" width="40" height="40" class="w-full h-full" />
    </span>

    <!-- Wordmark SVG vectorial diseñado para CupVE -->
    <div class="min-w-0 flex flex-col items-start">
      <h1 class="sr-only">CupVE</h1>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="1.6 0 116 34"
        preserveAspectRatio="xMinYMid meet"
        class="h-7 sm:h-8 w-auto self-start text-slate-900 dark:text-white overflow-visible"
        aria-hidden="true"
      >
        <!-- Letra C -->
        <path
          d="M 18.86 9.64 A 9 9 0 1 0 18.86 22.36"
          fill="none"
          stroke="currentColor"
          stroke-width="3.8"
          stroke-linecap="round"
        />
        <!-- Letra u -->
        <path
          d="M 25 12.5 V 19 A 6 6 0 0 0 37 19 V 12.5 M 37 12.5 V 25"
          fill="none"
          stroke="currentColor"
          stroke-width="3.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <!-- Letra p -->
        <path
          d="M 43 12.5 V 30.5"
          fill="none"
          stroke="currentColor"
          stroke-width="3.6"
          stroke-linecap="round"
        />
        <circle
          cx="49.25"
          cy="18.75"
          r="6.25"
          fill="none"
          stroke="currentColor"
          stroke-width="3.6"
        />

        <!-- Sombra cómic de la etiqueta VE -->
        <rect
          x="64.5"
          y="7"
          width="51"
          height="23"
          rx="7"
          class="fill-slate-900 dark:fill-emerald-400/50"
        />
        <!-- Etiqueta VE -->
        <rect
          x="62"
          y="4.5"
          width="51"
          height="23"
          rx="7"
          fill="#34d399"
          class="stroke-slate-900 dark:stroke-slate-200"
          stroke-width="2.2"
        />
        <!-- Letras V y E dentro de la etiqueta -->
        <path
          d="M 73.5 10.5 L 79 21.5 L 84.5 10.5"
          fill="none"
          stroke="#0f172a"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M 102.5 10.5 H 92.5 V 21.5 H 102.5 M 92.5 16 H 100.5"
          fill="none"
          stroke="#0f172a"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>

      <!-- Línea de estado bajo el wordmark -->
      <slot name="status" />
    </div>
  </div>
</template>
