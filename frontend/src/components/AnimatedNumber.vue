<template>
  <span>{{ formatNumber(display, decimals, maxDecimals ?? decimals) }}</span>
</template>

<script setup lang="ts">
import { useTween } from '../composables/useTween';
import { formatNumber } from '../utils/format';

interface Props {
  value: number;
  decimals?: number;
  maxDecimals?: number;
}

const props = withDefaults(defineProps<Props>(), { decimals: 2 });
const display = useTween(() => props.value);
</script>
