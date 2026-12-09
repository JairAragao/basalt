<template>
  <div class="relative" ref="root">
    <div class="field flex cursor-pointer items-center gap-1.5 !py-0 !pl-0 !pr-2" :class="{ 'border-accent': open }">
      <button type="button" class="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2.5 text-left" @click="toggle">
        <template v-if="multiple">
          <span class="truncate" :class="{ 'text-faint': !selectedValues.length }">{{ selectedValues.length ? multiLabel : placeholder }}</span>
        </template>
        <template v-else>
          <span v-if="selected && selected.color" class="h-2.5 w-2.5 flex-shrink-0 rounded-full" :style="{ background: selected.color }"></span>
          <span class="truncate" :class="{ 'text-faint': !selected }">{{ selected ? selected.label : placeholder }}</span>
        </template>
      </button>
      <button
        v-if="showClear"
        type="button"
        class="grid h-4 w-4 flex-shrink-0 place-items-center text-faint transition-colors hover:text-txt"
        aria-label="Limpar"
        @click.stop="clear"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-3.5 w-3.5"><path d="M6 6l8 8M14 6l-8 8" stroke-linecap="round" /></svg>
      </button>
      <svg viewBox="0 0 20 20" class="h-4 w-4 flex-shrink-0 text-faint" fill="none" stroke="currentColor" stroke-width="1.5" @click="toggle"><path d="M6 8l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </div>

    <transition name="dd">
      <div v-if="open" class="absolute z-50 mt-1 max-h-64 w-full min-w-[11rem] overflow-auto rounded-lg border border-ink-line bg-ink-700 p-1 shadow-xl">
        <div v-if="showSearch" class="sticky top-0 z-10 mb-1 bg-ink-700 px-0.5 pb-1 pt-0.5">
          <input
            ref="search"
            v-model="query"
            type="text"
            class="field h-7 !py-1 text-[12px]"
            placeholder="Buscar…"
            @keydown.enter.prevent="pickFirst"
            @keydown.esc.prevent.stop="close"
          />
        </div>
        <button
          v-for="opt in filtered"
          :key="String(opt.value)"
          type="button"
          class="dd-opt"
          :class="{ 'bg-ink-600': isSelected(opt) }"
          @click="pick(opt.value)"
        >
          <span v-if="opt.color" class="h-2.5 w-2.5 flex-shrink-0 rounded-full" :style="{ background: opt.color }"></span>
          <span class="flex-1 truncate">{{ opt.label }}</span>
          <svg v-if="isSelected(opt)" viewBox="0 0 20 20" class="h-3.5 w-3.5 flex-shrink-0 text-txt" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 10l3 3 7-7" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <div v-if="!filtered.length" class="px-2 py-1.5 text-[12px] text-faint">{{ normalized.length ? 'nada encontrado' : 'sem opções' }}</div>
      </div>
    </transition>
  </div>
</template>

<script>
export default {
  name: 'Dropdown',
  // sem declarar, o 'input' nativo da caixa de busca borbulha pro @input do pai
  emits: ['input'],
  props: {
    value: { default: null },
    options: { type: Array, default: () => [] },
    placeholder: { type: String, default: 'Selecionar' },
    clearable: { type: Boolean, default: false },
    // seleção múltipla: value é string ";"-joined; clicar alterna e mantém aberto
    multiple: { type: Boolean, default: false },
    // limiar acima do qual a caixa de busca aparece (0 = sempre; Infinity = nunca)
    searchThreshold: { type: Number, default: 8 },
  },
  data() {
    return { open: false, query: '' };
  },
  computed: {
    normalized() {
      return (this.options || []).map((o) =>
        o && typeof o === 'object'
          ? { value: o.value, label: o.label != null ? o.label : o.value, color: o.color }
          : { value: o, label: String(o) }
      );
    },
    // busca digitável: só surge quando a lista é grande o bastante pra atrapalhar
    showSearch() {
      return this.normalized.length >= this.searchThreshold;
    },
    filtered() {
      const q = this.norm(this.query);
      if (!q) return this.normalized;
      return this.normalized.filter((o) => this.norm(o.label).includes(q));
    },
    selected() {
      return this.normalized.find((o) => o.value === this.value) || null;
    },
    selectedValues() {
      if (!this.multiple) return [];
      return String(this.value == null ? '' : this.value).split(';').map((s) => s.trim()).filter(Boolean);
    },
    multiLabel() {
      const vals = this.selectedValues;
      if (vals.length === 1) { const o = this.normalized.find((x) => String(x.value) === vals[0]); return o ? o.label : vals[0]; }
      return `${vals.length} selecionados`;
    },
    showClear() {
      if (this.multiple) return this.clearable && this.selectedValues.length > 0;
      return this.clearable && this.value !== null && this.value !== undefined && this.value !== '';
    },
  },
  methods: {
    // NFD sem diacríticos + lowercase (mesma normalização do filtering.js)
    norm(s) {
      return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    },
    toggle() {
      this.open = !this.open;
      if (this.open) {
        this.query = '';
        this.$nextTick(() => {
          document.addEventListener('mousedown', this.onDoc);
          document.addEventListener('keydown', this.onEsc);
          if (this.showSearch && this.$refs.search) this.$refs.search.focus();
        });
      } else {
        this.unbind();
      }
    },
    // Enter na busca escolhe a 1ª opção visível (atalho de teclado)
    pickFirst() {
      if (this.filtered.length) this.pick(this.filtered[0].value);
    },
    pick(v) {
      if (this.multiple) {
        const set = this.selectedValues.slice();
        const sv = String(v);
        const i = set.indexOf(sv);
        if (i === -1) set.push(sv); else set.splice(i, 1);
        this.$emit('input', set.join(';')); // mantém aberto p/ escolher vários
        return;
      }
      this.$emit('input', v);
      this.close();
    },
    // X do trigger: single → null; multi → limpa a lista toda
    clear() {
      this.$emit('input', this.multiple ? '' : null);
    },
    isSelected(o) {
      if (this.multiple) return this.selectedValues.includes(String(o.value));
      return o.value === this.value;
    },
    onDoc(e) {
      if (this.$refs.root && !this.$refs.root.contains(e.target)) this.close();
    },
    onEsc(e) {
      if (e.key === 'Escape') this.close();
    },
    unbind() {
      document.removeEventListener('mousedown', this.onDoc);
      document.removeEventListener('keydown', this.onEsc);
    },
    close() {
      this.open = false;
      this.unbind();
    },
  },
  beforeUnmount() {
    this.unbind();
  },
};
</script>

<style scoped>
.dd-opt {
  @apply flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-txt transition-colors hover:bg-ink-600;
}
.dd-enter-active, .dd-leave-active { transition: opacity .12s ease, transform .12s ease; }
.dd-enter-from, .dd-leave-to { opacity: 0; transform: translateY(-4px); }
</style>
