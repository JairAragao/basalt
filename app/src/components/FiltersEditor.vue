<template>
  <div class="flex h-full flex-col">
    <div class="thin-scroll min-h-0 flex-1 overflow-y-auto pr-1">
      <div class="set-card overflow-hidden">
      <div
        v-for="(item, i) in items"
        :key="item.name"
        class="set-row !min-h-[46px] !gap-3 transition-colors hover:bg-ink-800/60"
        :class="{ 'bg-accent/[0.04]': item.active }"
        draggable="true"
        @dragstart="onDragStart(i)"
        @dragover.prevent="onDragOver(i)"
        @drop.prevent="onDrop(i)"
        @dragend="onDragEnd"
      >
        <span class="cursor-grab text-faint hover:text-muted" title="Arraste para reordenar">
          <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4"><circle cx="7" cy="5" r="1.3" /><circle cx="7" cy="10" r="1.3" /><circle cx="7" cy="15" r="1.3" /><circle cx="13" cy="5" r="1.3" /><circle cx="13" cy="10" r="1.3" /><circle cx="13" cy="15" r="1.3" /></svg>
        </span>

        <span class="flex-1 truncate text-[13px]" :class="item.active ? 'text-txt' : 'text-muted'">{{ item.label }}</span>
        <span class="pill flex-shrink-0 border border-ink-500 bg-ink-700 text-faint">{{ typeLabel(item.type) }}</span>
        <Toggle :model-value="item.active" @update:model-value="toggle(item)" />
      </div>
      </div>

      <div v-if="!items.length" class="px-1 py-2 text-[12.5px] text-faint">
        Nenhuma propriedade no schema. Crie propriedades na aba “Propriedades”.
      </div>
    </div>

    <div class="mt-3 flex flex-shrink-0 items-center gap-3 border-t border-ink-500 pt-3">
      <span v-if="error" class="flex-1 truncate text-[12px] text-red-300" :title="error">{{ error }}</span>
      <span v-else class="flex-1 truncate text-[12px] text-faint">{{ activeCount }} filtro(s) selecionado(s)</span>
      <button class="btn-primary" @click="save">Aplicar filtros</button>
    </div>
  </div>
</template>

<script>
import Toggle from './Toggle.vue';

const TYPE_LABELS = {
  string: 'Texto',
  enum: 'Lista',
  multiselect: 'Seleção múltipla',
  user: 'Usuário',
  milestone: 'Milestone',
  int: 'Número',
  boolean: 'Sim/Não',
  datetime: 'Data',
  formula: 'Fórmula',
};

export default {
  name: 'FiltersEditor',
  components: { Toggle },
  props: {
    config: { type: Object, required: true },
    // lista efetiva de filtros (override local ?? compartilhada). null → cai no board.
    currentFilters: { type: Array, default: null },
  },
  emits: ['apply-local'],
  data() {
    return {
      items: [],
      error: '',
      dragFrom: null,
    };
  },
  computed: {
    activeCount() { return this.items.filter((i) => i.active).length; },
  },
  created() {
    this.load();
  },
  methods: {
    load() {
      const props = (this.config.schema && this.config.schema.properties) || {};
      const current = this.currentFilters != null
        ? this.currentFilters
        : ((this.config.board && this.config.board.filters) || []);
      // primeiro, na ordem dos filtros já configurados; depois o resto do schema.
      const ordered = [];
      const seen = new Set();
      current.forEach((name) => {
        if (props[name] && !seen.has(name)) { ordered.push(name); seen.add(name); }
      });
      Object.keys(props).forEach((name) => {
        if (!seen.has(name)) { ordered.push(name); seen.add(name); }
      });
      this.items = ordered.map((name) => {
        const spec = props[name] || {};
        return {
          name,
          label: spec.label || name,
          type: spec.type || 'string',
          active: current.includes(name),
        };
      });
    },
    typeLabel(t) { return TYPE_LABELS[t] || t; },
    toggle(item) { item.active = !item.active; },
    onDragStart(i) { this.dragFrom = i; },
    onDragOver(i) {
      if (this.dragFrom === null || this.dragFrom === i) return;
      const moved = this.items.splice(this.dragFrom, 1)[0];
      this.items.splice(i, 0, moved);
      this.dragFrom = i;
    },
    onDrop() { this.dragFrom = null; },
    onDragEnd() { this.dragFrom = null; },
    save() {
      this.error = '';
      const filters = this.items.filter((i) => i.active).map((i) => i.name);
      // aplica LOCAL (por máquina). O App decide se vira override e mostra o
      // banner "salvar pra todos" quando difere do compartilhado.
      this.$emit('apply-local', filters);
    },
  },
};
</script>
