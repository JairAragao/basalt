<template>
  <!-- rail fixo à esquerda (padrão ACM): w-14 recolhida (default) ↔ w-60, botão
       flutuante na borda direita com chevron que rotaciona ao recolher -->
  <nav
    class="relative flex flex-shrink-0 flex-col overflow-visible border-r border-ink-500 bg-ink-850 py-3 transition-all duration-300"
    :class="open ? 'w-60' : 'w-14'"
    aria-label="Navegação principal"
  >
    <button
      type="button"
      class="absolute -right-3.5 top-6 z-30 flex h-7 w-7 items-center justify-center rounded-md bg-accent text-ink-900 shadow-lg transition-all duration-300 hover:scale-105"
      :title="open ? 'Recolher menu' : 'Expandir menu'"
      :aria-expanded="open ? 'true' : 'false'"
      @click="toggle"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4 transition-transform duration-300" :class="{ 'rotate-180': !open }"><path d="M12 5l-5 5 5 5" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>

    <template v-for="(sec, si) in sections" :key="sec.title">
      <div v-if="open" class="mb-1 px-4 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-faint/80" :class="si ? 'mt-5' : ''">{{ sec.title }}</div>
      <div v-else-if="si" class="mx-3 my-3 h-px bg-ink-500/60"></div>

      <button
        v-for="it in sec.items"
        :key="it.id"
        type="button"
        class="side-item group"
        :class="isActive(it) ? 'bg-ink-600/80 text-txt' : 'text-faint hover:bg-ink-700/70 hover:text-muted'"
        :title="open ? it.hint : it.label"
        :aria-current="isActive(it) ? 'page' : null"
        @click="go(it)"
      >
        <span v-if="isActive(it)" class="absolute -left-1.5 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-accent"></span>
        <span class="relative flex-shrink-0">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-[18px] w-[18px]" :class="isActive(it) ? 'text-accent' : ''" v-html="it.svg"></svg>
          <span v-if="!open && alertOf(it)" class="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-red-400 ring-2 ring-ink-850"></span>
        </span>
        <template v-if="open">
          <span class="min-w-0 flex-1 truncate text-left">{{ it.label }}</span>
          <span
            v-if="badgeOf(it) != null"
            class="flex-shrink-0 rounded px-1.5 py-px text-[10.5px] font-medium"
            :class="alertOf(it) ? 'bg-red-500/15 text-red-300' : 'bg-ink-700 text-faint'"
            :title="alertOf(it) ? alertOf(it) : null"
          >{{ badgeOf(it) }}</span>
        </template>
      </button>
    </template>

    <div class="mt-auto">
      <button
        v-if="updatePending"
        type="button"
        class="side-item mb-1 border border-accent/50 bg-accent/10 text-accent hover:bg-accent/15"
        :title="open ? null : 'Atualização disponível'"
        @click="$emit('open-update')"
      >
        <span class="relative flex-shrink-0">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-[18px] w-[18px]"><path d="M10 3v9M6 8l4 4 4-4M4 16h12" stroke-linecap="round" stroke-linejoin="round" /></svg>
          <span class="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent"></span>
        </span>
        <span v-if="open" class="truncate">Atualização disponível</span>
      </button>

      <div class="mx-3 mb-2 h-px bg-ink-500/60"></div>
      <button
        type="button"
        class="side-item text-faint hover:bg-ink-700/70 hover:text-muted"
        :title="open ? null : 'Configurações'"
        @click="$emit('open-settings')"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-[18px] w-[18px] flex-shrink-0">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span v-if="open" class="truncate">Configurações</span>
      </button>

      <div
        class="mt-1 select-none px-2 font-mono text-[10px] leading-none text-faint/70"
        :class="open ? 'pl-4 text-left' : 'text-center'"
        :title="'Versão do Basalt: ' + version"
      >{{ open ? ('v' + version) : version }}</div>
    </div>
  </nav>
</template>

<script>
const openKey = 'basalt.sidebarOpen';

// ícones 20×20 (stroke herdado do <svg>)
const ICONS = {
  kanban: '<rect x="3" y="3.5" width="4" height="13" rx="1.2" /><rect x="8.5" y="3.5" width="4" height="8.5" rx="1.2" /><rect x="14" y="3.5" width="3.5" height="11" rx="1.2" />',
  timeline: '<path d="M3 4.5v11M3 15.5h14" stroke-linecap="round" /><rect x="5.5" y="5" width="7" height="2.6" rx="1.3" /><rect x="8" y="9" width="8" height="2.6" rx="1.3" /><rect x="6" y="12.6" width="4.5" height="1.8" rx=".9" />',
  milestones: '<path d="M5 17.5V3M5 3.5h9.5l-2 3.25 2 3.25H5" stroke-linecap="round" stroke-linejoin="round" />',
  dashboard: '<path d="M3 17V9M8 17V4M13 17v-6M18 17V7" stroke-linecap="round" />',
  extensions: '<path d="M7.5 3h3.3v2.1a1.25 1.25 0 0 0 2.5 0V3H15v3.3h2.1a1.25 1.25 0 0 1 0 2.5H15V12h1.7a.8.8 0 0 1 .8.8v3.7H3.5V3.8a.8.8 0 0 1 .8-.8h3.2Z" stroke-linecap="round" stroke-linejoin="round" />',
};

export default {
  name: 'Sidebar',
  props: {
    active: { type: String, default: 'tasks' }, // tasks | milestones | dashboard | extensions
    view: { type: String, default: 'kanban' },   // kanban | timeline (modo das tarefas)
    version: { type: String, default: '' },
    updatePending: { type: Boolean, default: false },
    // { tasks, milestonesActive, milestonesOverdue }
    counts: { type: Object, default: () => ({}) },
  },
  emits: ['navigate', 'open-settings', 'set-view', 'open-update'],
  data() {
    return {
      open: this.loadOpen(),
      sections: [
        {
          title: 'Visualizações',
          items: [
            { id: 'dashboard', kind: 'page', label: 'Dashboard', hint: 'Relatórios e gráficos', svg: ICONS.dashboard },
            { id: 'milestones', kind: 'page', label: 'Milestones', hint: 'Metas com prazo e % de conclusão', svg: ICONS.milestones },
            { id: 'kanban', kind: 'view', label: 'Kanban', hint: 'Tarefas por etapa', svg: ICONS.kanban },
            { id: 'timeline', kind: 'view', label: 'Timeline', hint: 'Milestones e tarefas no tempo', svg: ICONS.timeline },
          ],
        },
        {
          title: 'Ferramentas',
          items: [
            { id: 'extensions', kind: 'page', label: 'Extensões', hint: 'Plugins do vault', svg: ICONS.extensions },
          ],
        },
      ],
    };
  },
  methods: {
    loadOpen() {
      try { return localStorage.getItem(openKey) === '1'; } catch (e) { return false; }
    },
    toggle() {
      this.open = !this.open;
      try { localStorage.setItem(openKey, this.open ? '1' : '0'); } catch (e) { /* ignore */ }
    },
    isActive(it) {
      return it.kind === 'view' ? (this.active === 'tasks' && this.view === it.id) : this.active === it.id;
    },
    go(it) {
      if (it.kind === 'view') this.$emit('set-view', it.id);
      else this.$emit('navigate', it.id);
    },
    badgeOf(it) {
      const c = this.counts || {};
      if (it.id === 'kanban') return c.tasks ?? null;
      if (it.id === 'milestones') return c.milestonesActive || null;
      return null;
    },
    alertOf(it) {
      const n = (this.counts || {}).milestonesOverdue;
      return it.id === 'milestones' && n ? `${n} milestone(s) atrasado(s)` : '';
    },
  },
};
</script>

<style scoped>
.side-item {
  @apply relative mx-1.5 mb-0.5 flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] transition-colors;
}
</style>
