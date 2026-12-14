<template>
  <input
    type="text"
    inputmode="decimal"
    autocomplete="off"
    :value="shownValue"
    @focus="handleFocus"
    @blur="isFocused = false"
    @input="handleInput"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useTween } from '../composables/useTween';
import { formatNumber, parseLocaleNumber } from '../utils/format';

interface Props {
  /** Plain numeric string ("1234.5") or empty. */
  modelValue: string;
  decimals?: number;
}

const props = withDefaults(defineProps<Props>(), { decimals: 2 });
const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const isFocused = ref<boolean>(false);
const typedText = ref<string>('');

const numericValue = computed<number>(() => {
  const value = parseFloat(props.modelValue);
  return Number.isNaN(value) ? 0 : value;
});
const tweened = useTween(() => numericValue.value, 300);

const formatted = (value: number): string => formatNumber(value, 0, props.decimals);

// While typing, show exactly what the user typed; otherwise the formatted (animated) amount.
const shownValue = computed<string>(() => {
  if (isFocused.value) return typedText.value;
  return props.modelValue.trim() === '' ? '' : formatted(tweened.value);
});

const handleFocus = (event: FocusEvent): void => {
  typedText.value = props.modelValue.trim() === '' ? '' : formatted(numericValue.value);
  isFocused.value = true;
  const input = event.target as HTMLInputElement;
  requestAnimationFrame(() => input.select());
};

const handleInput = (event: Event): void => {
  typedText.value = (event.target as HTMLInputElement).value;
  const parsed = parseLocaleNumber(typedText.value);
  emit('update:modelValue', parsed === null ? '' : String(Number(parsed.toFixed(props.decimals))));
};
</script>
