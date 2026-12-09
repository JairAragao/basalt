<template>
  <button
    type="button"
    role="switch"
    :aria-checked="modelValue ? 'true' : 'false'"
    :disabled="disabled"
    class="relative inline-flex flex-shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:opacity-40"
    :class="[modelValue ? 'bg-accent' : 'bg-ink-500 hover:bg-ink-line', size === 'sm' ? 'h-4 w-7' : 'h-5 w-9']"
    @click="$emit('update:modelValue', !modelValue)"
  >
    <span
      class="inline-block transform rounded-full bg-white shadow transition-transform duration-200"
      :class="size === 'sm'
        ? ['h-3 w-3', modelValue ? 'translate-x-[14px]' : 'translate-x-0.5']
        : ['h-4 w-4', modelValue ? 'translate-x-[18px]' : 'translate-x-0.5']"
    ></span>
  </button>
</template>

<script>
export default {
  name: 'Toggle',
  props: {
    modelValue: { type: Boolean, default: false },
    size: { type: String, default: 'md' }, // md | sm
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
};
</script>
