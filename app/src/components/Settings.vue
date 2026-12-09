<template>
  <div class="fixed inset-0 z-40 grid place-items-center bg-black/50 backdrop-blur-[2px]" @mousedown.self="$emit('close')">
    <div class="flex h-[86vh] w-[1000px] max-w-[95vw] overflow-hidden rounded-xl border border-ink-500 bg-ink-800 shadow-2xl">
      <!-- navegação -->
      <nav class="flex w-52 flex-shrink-0 flex-col border-r border-ink-500 bg-ink-850 px-2 py-4">
        <div class="mb-4 px-2.5 text-[14px] font-semibold text-txt">Configurações</div>
        <template v-for="(sec, si) in sections" :key="sec.title">
          <div class="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint/80" :class="si ? 'mt-4' : ''">{{ sec.title }}</div>
          <button
            v-for="t in sec.tabs"
            :key="t.id"
            type="button"
            class="relative mb-0.5 flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-left text-[13px] transition-colors"
            :class="tab === t.id ? 'bg-ink-600/80 text-txt' : 'text-faint hover:bg-ink-700/70 hover:text-muted'"
            @click="tab = t.id"
          >
            <span v-if="tab === t.id" class="absolute -left-2 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-accent"></span>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-4 w-4 flex-shrink-0" :class="tab === t.id ? 'text-accent' : ''" v-html="t.svg"></svg>
            {{ t.label }}
          </button>
        </template>
      </nav>

      <!-- conteúdo -->
      <div class="flex min-w-0 flex-1 flex-col">
        <header class="flex flex-shrink-0 items-start gap-3 border-b border-ink-500 px-6 py-4">
          <div class="min-w-0 flex-1">
            <h2 class="text-[15px] font-semibold text-txt">{{ current.label }}</h2>
            <p class="mt-0.5 text-[12.5px] leading-relaxed text-faint">{{ current.desc }}</p>
          </div>
          <button class="icon-btn h-7 w-7 flex-shrink-0" title="Fechar" @click="$emit('close')">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-4 w-4"><path d="M13 7l-6 6M7 7l6 6" stroke-linecap="round" /></svg>
          </button>
        </header>

        <div class="min-h-0 flex-1 overflow-hidden px-6 py-4">
          <StatusEditor
            v-if="tab === 'status'"
            :config="config"
            @saved="(c) => $emit('saved', c)"
          />
          <FiltersEditor
            v-else-if="tab === 'filters'"
            :config="config"
            :current-filters="currentFilters"
            @apply-local="(f) => $emit('apply-local-filters', f)"
          />
          <CardEditor
            v-else-if="tab === 'card'"
            :config="config"
            @saved="(c) => $emit('saved', c)"
          />
          <SyncSettings
            v-else-if="tab === 'sync'"
            :last-pull-at="lastPullAt"
          />
          <GitHistory
            v-else-if="tab === 'history'"
            :tasks="tasks"
            @open-task="(p) => $emit('open-task', p)"
          />
          <UpdateSettings
            v-else-if="tab === 'updates'"
            :version="version"
          />
          <PropertyEditor
            v-else
            :config="config"
            @saved="(c) => $emit('saved', c)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import StatusEditor from './StatusEditor.vue';
import PropertyEditor from './PropertyEditor.vue';
import FiltersEditor from './FiltersEditor.vue';
import CardEditor from './CardEditor.vue';
import SyncSettings from './SyncSettings.vue';
import UpdateSettings from './UpdateSettings.vue';
import GitHistory from './GitHistory.vue';

const TABS = [
  { id: 'status', label: 'Status', desc: 'Grupos e etapas do kanban, cores, descrição de cada etapa e qual grupo conta como concluído.', svg: '<rect x="3" y="3.5" width="4" height="13" rx="1.2" /><rect x="8.5" y="3.5" width="4" height="8.5" rx="1.2" /><rect x="14" y="3.5" width="3.5" height="11" rx="1.2" />' },
  { id: 'properties', label: 'Propriedades', desc: 'Campos das tarefas: nome, tipo, opções com cor, limites e fórmulas.', svg: '<path d="M4 6h12M4 10h12M4 14h7" stroke-linecap="round" />' },
  { id: 'filters', label: 'Filtros', desc: 'Quais propriedades viram filtro na barra superior, na ordem em que aparecem. A seleção é só sua (por computador); depois de aplicar, a barra oferece salvar pra todos.', svg: '<path d="M3.5 5h13l-5 6v4.5l-3 1.5v-6l-5-6Z" stroke-linejoin="round" />' },
  { id: 'card', label: 'Cartão', desc: 'O que aparece na face do cartão do kanban, antes de abrir a tarefa.', svg: '<rect x="3.5" y="4" width="13" height="12" rx="2" /><path d="M6.5 8h7M6.5 11h4" stroke-linecap="round" />' },
  { id: 'sync', label: 'Sync', desc: 'Sincronização com o remoto do vault e saúde do git.', svg: '<path d="M15.5 8A6 6 0 0 0 5 6.2M4.5 12A6 6 0 0 0 15 13.8" stroke-linecap="round" /><path d="M15.5 4v4h-4M4.5 16v-4h4" stroke-linecap="round" stroke-linejoin="round" />' },
  { id: 'history', label: 'Histórico', desc: 'Todos os commits do vault (tarefas, config, assets), do mais recente ao mais antigo. Clique num commit de tarefa para abrir o diff.', svg: '<circle cx="10" cy="10" r="6.5" /><path d="M10 6.5V10l2.5 1.5" stroke-linecap="round" stroke-linejoin="round" />' },
  { id: 'updates', label: 'Atualizações', desc: 'Versão instalada, verificação de atualização e novidades de cada versão.', svg: '<path d="M10 3.5v9M6.5 9l3.5 3.5L13.5 9M4.5 16h11" stroke-linecap="round" stroke-linejoin="round" />' },
];

export default {
  name: 'Settings',
  components: { StatusEditor, PropertyEditor, FiltersEditor, CardEditor, SyncSettings, UpdateSettings, GitHistory },
  props: {
    config: { type: Object, required: true },
    lastPullAt: { type: Number, default: null }, // timestamp do último pull OK (App)
    initialTab: { type: String, default: 'status' },
    version: { type: String, default: '' },
    currentFilters: { type: Array, default: null }, // lista efetiva de filtros (local ?? shared)
    tasks: { type: Array, default: () => [] }, // p/ o histórico global resolver título das tarefas
  },
  emits: ['saved', 'apply-local-filters', 'open-task', 'close'],
  data() {
    const ids = TABS.map((t) => t.id);
    return {
      tab: ids.includes(this.initialTab) ? this.initialTab : 'status',
      sections: [
        { title: 'Board', tabs: TABS.slice(0, 4) },
        { title: 'Sistema', tabs: TABS.slice(4) },
      ],
    };
  },
  computed: {
    current() { return TABS.find((t) => t.id === this.tab) || TABS[0]; },
  },
};
</script>
