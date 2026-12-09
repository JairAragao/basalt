<template>
  <Board
    v-if="view === 'kanban'"
    :tasks="tasks"
    :config="config"
    :color-columns="colorColumns"
    :sort="sort"
    :filter-key="filterKey"
    @open="$emit('open', $event)"
    @delete="$emit('delete', $event)"
    @moved="$emit('moved', $event)"
    @config-saved="$emit('config-saved', $event)"
    @error="$emit('error', $event)"
  />
  <TimelineView
    v-else
    :tasks="tasks"
    :config="config"
    @open="$emit('open', $event)"
    @open-milestone="$emit('open-milestone', $event)"
  />
</template>

<script>
import Board from '../components/Board.vue';
import TimelineView from '../components/TimelineView.vue';

// Extração MÍNIMA do bloco board/tabela do App.vue — pass-through puro de
// props/eventos, zero lógica própria (a lógica continua no App).
export default {
  name: 'TasksView',
  components: { Board, TimelineView },
  props: {
    tasks: { type: Array, default: () => [] },
    config: { type: Object, required: true },
    view: { type: String, default: 'kanban' }, // 'kanban' | 'timeline'
    colorColumns: { type: Boolean, default: false },
    sort: { type: Object, default: null },
    filterKey: { type: String, default: '' }, // assinatura dos filtros (reseta janelas de render)
  },
  emits: ['open', 'delete', 'moved', 'config-saved', 'error', 'open-milestone'],
};
</script>
