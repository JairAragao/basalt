<template>
  <div class="flex h-full min-h-0 flex-col">
    <!-- barra da timeline -->
    <div class="flex flex-shrink-0 flex-wrap items-center gap-2 border-b border-ink-500/70 px-4 py-2">
      <div class="flex rounded-md border border-ink-500 p-0.5">
        <button
          v-for="(z, key) in zooms"
          :key="key"
          type="button"
          class="rounded px-2.5 py-1 text-[12px] transition-colors"
          :class="prefs.zoom === key ? 'bg-ink-600 text-txt' : 'text-faint hover:text-muted'"
          @click="setPref('zoom', key)"
        >{{ z.label }}</button>
      </div>
      <button
        type="button"
        class="h-8 rounded-md border border-ink-500 px-2.5 text-[12px] text-muted transition-colors hover:text-txt"
        @click="scrollToToday(true)"
      >Hoje</button>
      <span class="mx-1 h-5 w-px bg-ink-500"></span>
      <button
        type="button"
        class="flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12px] transition-colors"
        :class="prefs.showDone ? 'border-accent/60 bg-accent/15 text-txt' : 'border-ink-500 text-faint hover:text-muted'"
        @click="setPref('showDone', !prefs.showDone)"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-3.5 w-3.5"><circle cx="10" cy="10" r="7" /><path d="M7 10.5l2 2 4-4.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
        Concluídas
      </button>
      <span v-if="dateProps.length" class="ml-1 text-[12px] text-faint">Prazo da tarefa</span>
      <Dropdown
        v-if="dateProps.length"
        :value="endProp"
        :options="dateProps"
        placeholder="Nenhum"
        clearable
        class="w-40"
        @input="(v) => setPref('endProp', v || '')"
      />
      <div class="flex-1"></div>
      <div class="hidden items-center gap-3 text-[11px] text-faint xl:flex">
        <span class="flex items-center gap-1"><span class="h-2 w-4 rounded-sm bg-accent/70"></span>milestone</span>
        <span class="flex items-center gap-1"><span class="h-1.5 w-4 rounded-sm bg-muted/60"></span>tarefa</span>
        <span class="flex items-center gap-1"><span class="h-2 w-2 rotate-45 bg-red-400"></span>prazo vencido</span>
      </div>
    </div>

    <div v-if="!rows.length" class="grid flex-1 place-items-center text-center">
      <div>
        <div class="text-[14px] text-muted">Nada pra mostrar na timeline.</div>
        <div class="mt-1 text-[12.5px] text-faint">Crie milestones com início e prazo, ou ajuste os filtros.</div>
      </div>
    </div>

    <div v-else ref="scroller" class="thin-scroll relative min-h-0 flex-1 overflow-auto">
      <div class="relative" :style="{ width: totalWidth + 'px' }">
        <!-- cabeçalho fixo: meses + dias/semanas -->
        <div class="sticky top-0 z-30 flex border-b border-ink-500 bg-ink-850">
          <div class="sticky left-0 z-10 flex flex-shrink-0 items-end border-r border-ink-500 bg-ink-850 px-4 pb-1.5 text-[11px] font-medium uppercase tracking-wide text-faint" :style="{ width: LEFT + 'px', height: '48px' }">
            {{ milestones.length ? 'Milestone / tarefa' : 'Tarefa' }}
          </div>
          <div class="relative flex-shrink-0" :style="{ width: gridWidth + 'px', height: '48px' }">
            <div
              v-for="m in ticks.months"
              :key="'m' + m.day"
              class="absolute top-0 h-6 border-l border-ink-500 pl-2 pt-1 text-[11.5px] font-medium capitalize text-muted"
              :style="{ left: x(m.day) + 'px' }"
            >{{ m.label }}</div>
            <div
              v-for="t in ticks.minor"
              :key="'d' + t.day"
              class="absolute bottom-0 h-6 pt-1 text-center text-[10.5px]"
              :class="[t.day === today ? 'font-semibold text-accent' : (t.weekend ? 'text-faint/60' : 'text-faint')]"
              :style="{ left: x(t.day) + px / 2 - 12 + 'px', width: '24px' }"
            >{{ t.label }}</div>
          </div>
        </div>

        <!-- grade de fundo: fins de semana, viradas de mês e hoje -->
        <div class="pointer-events-none absolute bottom-0 top-12" :style="{ left: LEFT + 'px', width: gridWidth + 'px' }">
          <template v-if="prefs.zoom === 'semana'">
            <div
              v-for="t in weekendTicks"
              :key="'w' + t.day"
              class="absolute bottom-0 top-0 bg-ink-800/50"
              :style="{ left: x(t.day) + 'px', width: px + 'px' }"
            ></div>
          </template>
          <div
            v-for="m in ticks.months"
            :key="'g' + m.day"
            class="absolute bottom-0 top-0 w-px bg-ink-500/50"
            :style="{ left: x(m.day) + 'px' }"
          ></div>
          <div class="absolute bottom-0 top-0 z-20 w-0.5 bg-accent/80" :style="{ left: x(today) + px / 2 + 'px' }">
            <span class="absolute -top-0.5 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-accent"></span>
          </div>
        </div>

        <!-- linhas -->
        <div v-for="r in rows" :key="rowKey(r)" class="group/row relative flex border-b border-ink-500/40" :class="rowClass(r)">
          <!-- coluna fixa da esquerda -->
          <div
            class="sticky left-0 z-10 flex flex-shrink-0 items-center gap-2 border-r border-ink-500 pr-3"
            :class="leftClass(r)"
            :style="{ width: LEFT + 'px', paddingLeft: r.kind === 'task' ? '34px' : '12px' }"
            @click="onRowClick(r)"
          >
            <template v-if="r.kind === 'milestone' || r.kind === 'loose'">
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" class="h-3.5 w-3.5 flex-shrink-0 text-faint transition-transform" :class="{ '-rotate-90': collapsedMap[r.group] }"><path d="M6 8l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" /></svg>
              <span v-if="r.kind === 'milestone'" class="h-2.5 w-2.5 flex-shrink-0 rounded-sm" :style="{ background: msColor(r.milestone) }"></span>
              <span class="min-w-0 flex-1 truncate text-[13px] font-medium" :class="r.kind === 'loose' ? 'text-muted' : 'text-txt'">
                {{ r.kind === 'loose' ? 'Sem milestone' : r.milestone.titulo }}
              </span>
              <span v-if="r.kind === 'milestone' && r.start == null" class="flex-shrink-0 text-[11px] italic text-faint">sem datas</span>
              <span class="flex-shrink-0 rounded bg-ink-700 px-1.5 text-[11px] text-faint">{{ r.visible }}</span>
              <button
                v-if="r.kind === 'milestone'"
                type="button"
                class="icon-btn h-6 w-6 flex-shrink-0 opacity-0 group-hover/row:opacity-100"
                title="Abrir milestone"
                @click.stop="$emit('open-milestone', r.milestone.id)"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-3.5 w-3.5"><path d="M8 5h7v7M15 5l-9 9" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </button>
            </template>
            <template v-else-if="r.kind === 'task'">
              <span class="h-2 w-2 flex-shrink-0 rounded-full" :style="{ background: stageColor(r.task) }"></span>
              <span class="min-w-0 flex-1 truncate text-[12.5px]" :class="r.done ? 'text-faint line-through decoration-ink-line' : 'text-muted group-hover/row:text-txt'">{{ taskTitle(r.task) }}</span>
            </template>
            <button v-else type="button" class="text-[12px] text-accent hover:underline" @click.stop="expandMore(r.group)">
              + {{ r.hidden }} tarefas
            </button>
          </div>

          <!-- área das barras -->
          <div class="relative flex-shrink-0" :style="{ width: gridWidth + 'px' }">
            <!-- milestone: faixa com preenchimento de progresso -->
            <div
              v-if="r.kind === 'milestone' && r.start != null"
              class="absolute top-1/2 flex h-6 -translate-y-1/2 cursor-pointer items-center overflow-hidden rounded-md border transition-[filter] hover:brightness-125"
              :class="r.hasDates ? '' : 'border-dashed'"
              :style="msBarStyle(r)"
              :title="msTitle(r)"
              @click="$emit('open-milestone', r.milestone.id)"
            >
              <div class="absolute inset-y-0 left-0" :style="{ width: r.pct + '%', background: msColor(r.milestone), opacity: 0.55 }"></div>
              <span class="relative z-10 truncate px-2 text-[11px] font-semibold text-txt">{{ r.pct }}% · {{ r.done }}/{{ r.total }}</span>
            </div>
            <span
              v-if="r.kind === 'milestone' && r.start != null"
              class="absolute top-1/2 -translate-y-1/2 whitespace-nowrap pl-2 text-[11px]"
              :class="r.overdue ? 'text-red-300' : 'text-faint'"
              :style="{ left: x(r.end) + px + 'px' }"
            >{{ r.milestone.prazo ? (r.overdue ? 'atrasado · ' : 'prazo ') + fmtDay(dayOf(r.milestone.prazo)) : '' }}</span>

            <!-- tarefa: barra fina na cor da etapa -->
            <template v-if="r.kind === 'task'">
              <div
                class="absolute top-1/2 h-3.5 -translate-y-1/2 cursor-pointer rounded-full transition-[filter] hover:brightness-125"
                :class="{ 'ring-1 ring-red-400/80': r.overdue }"
                :style="taskBarStyle(r)"
                :title="taskTip(r)"
                @click="$emit('open', r.task)"
              ></div>
              <span
                v-if="r.deadline != null"
                class="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px]"
                :class="r.overdue ? 'bg-red-400' : 'bg-muted'"
                :style="{ left: x(r.deadline) + px / 2 + 'px' }"
                :title="'Prazo: ' + fmtDay(r.deadline)"
              ></span>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { unref } from 'vue';
import Dropdown from './Dropdown.vue';
import { ZOOMS, dayOf, buildRows, computeRange, headerTicks, fmtDay } from '../timeline';
import { milestonePropKey, statusMeta, sortMilestones } from '../milestones';

const PREFS_KEY = 'basalt.timeline';
const LEFT = 320;

export default {
  name: 'TimelineView',
  components: { Dropdown },
  inject: { injectedMilestones: { from: 'basaltMilestones', default: null } },
  props: {
    tasks: { type: Array, default: () => [] },
    config: { type: Object, required: true },
  },
  emits: ['open', 'open-milestone'],
  data() {
    return {
      LEFT,
      zooms: ZOOMS,
      prefs: this.loadPrefs(),
      extraCap: {},
      centered: false,
    };
  },
  computed: {
    board() { return this.config.board || {}; },
    statusKey() { return this.board.groupBy || 'status'; },
    properties() { return (this.config.schema && this.config.schema.properties) || {}; },
    milestones() { return sortMilestones(unref(this.injectedMilestones) || []); },
    today() { return dayOf(new Date().toISOString()); },
    px() { return (ZOOMS[this.prefs.zoom] || ZOOMS.mes).px; },
    // props de data que servem de prazo da tarefa (auditoria fica de fora)
    dateProps() {
      return Object.keys(this.properties)
        .filter((k) => this.properties[k].type === 'datetime' && !this.properties[k].auto)
        .map((k) => ({ value: k, label: this.properties[k].label || k }));
    },
    endProp() {
      const keys = this.dateProps.map((d) => d.value);
      if (this.prefs.endProp === '') return null; // usuário limpou
      if (this.prefs.endProp && keys.includes(this.prefs.endProp)) return this.prefs.endProp;
      return keys.find((k) => /prazo|deadline|entrega|due/i.test(k)) || null;
    },
    collapsedMap() { return { _loose: true, ...(this.prefs.collapsed || {}) }; },
    rows() {
      return buildRows({
        milestones: this.milestones,
        tasks: this.tasks,
        propKey: milestonePropKey(this.config.schema),
        doneStageIds: this.config.doneStageIds,
        statusKey: this.statusKey,
        endProp: this.endProp,
        today: this.today,
        showDone: this.prefs.showDone,
        collapsed: this.collapsedMap,
        extraCap: this.extraCap,
      });
    },
    range() { return computeRange(this.rows, this.today); },
    gridWidth() { return this.range.days * this.px; },
    totalWidth() { return LEFT + this.gridWidth; },
    ticks() { return headerTicks(this.range, this.prefs.zoom); },
    weekendTicks() { return this.ticks.minor.filter((t) => t.weekend); },
  },
  watch: {
    'prefs.zoom'() { this.$nextTick(() => this.scrollToToday(false)); },
    // eixo cresceu pra trás (dados chegando): compensa pra não mudar o que está na tela
    'range.start'(n, o) {
      const el = this.$refs.scroller;
      if (el && o != null && n !== o) this.$nextTick(() => { el.scrollLeft += (o - n) * this.px; });
    },
    // o scroller só existe quando há linhas; centraliza em hoje na 1ª vez que aparece
    'rows.length'(n) {
      if (n && !this.centered) this.$nextTick(() => this.scrollToToday(false));
    },
  },
  mounted() {
    this.$nextTick(() => this.scrollToToday(false));
  },
  methods: {
    dayOf,
    fmtDay,
    loadPrefs() {
      const def = { zoom: 'mes', showDone: false, endProp: null, collapsed: {} };
      try { return { ...def, ...(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') || {}) }; } catch (e) { return def; }
    },
    setPref(key, value) {
      this.prefs = { ...this.prefs, [key]: value };
      try { localStorage.setItem(PREFS_KEY, JSON.stringify(this.prefs)); } catch (e) { /* ignore */ }
    },
    // "mostrar mais" amplia o corte de 150 por grupo, de 150 em 150
    expandMore(group) {
      this.extraCap = { ...this.extraCap, [group]: (this.extraCap[group] || 0) + 150 };
    },
    x(day) { return (day - this.range.start) * this.px; },
    scrollToToday(smooth) {
      const el = this.$refs.scroller;
      if (!el) return;
      this.centered = true;
      const left = Math.max(0, this.x(this.today) - (el.clientWidth - LEFT) / 3);
      el.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
    },
    onRowClick(r) {
      if (r.kind === 'task') this.$emit('open', r.task);
      else if (r.kind === 'milestone' || r.kind === 'loose') {
        const collapsed = { ...(this.prefs.collapsed || {}), [r.group]: !this.collapsedMap[r.group] };
        this.setPref('collapsed', collapsed);
      }
    },
    rowKey(r) { return r.kind === 'task' ? 't' + r.task.id : r.kind + r.group; },
    rowClass(r) {
      if (r.kind === 'milestone') return 'h-11 bg-ink-850/60';
      if (r.kind === 'loose') return 'h-11 bg-ink-850/60';
      return 'h-9 hover:bg-ink-800/60';
    },
    leftClass(r) {
      const base = 'cursor-pointer select-none';
      if (r.kind === 'task') return base + ' bg-ink-900 group-hover/row:bg-ink-800';
      return base + ' bg-ink-850 hover:bg-ink-800';
    },
    msColor(m) { return m.cor || statusMeta(m.status).color; },
    msBarStyle(r) {
      const c = this.msColor(r.milestone);
      return {
        left: this.x(r.start) + 'px',
        width: Math.max(this.px, (r.end - r.start + 1) * this.px) + 'px',
        background: c + '22',
        borderColor: r.overdue ? '#f87171' : c + 'aa',
      };
    },
    msTitle(r) {
      const m = r.milestone;
      const datas = `${m.inicio ? fmtDay(dayOf(m.inicio)) : '…'} → ${m.prazo ? fmtDay(dayOf(m.prazo)) : '…'}`;
      return `${m.titulo}\n${statusMeta(m.status).label} · ${datas}\n${r.done} de ${r.total} concluídas (${r.pct}%)`;
    },
    stageColor(t) {
      for (const g of this.board.statusGroups || []) {
        const s = (g.stages || []).find((x) => x.id === t[this.statusKey]);
        if (s) return s.color || '#6f7787';
      }
      return '#4b4b4b';
    },
    taskBarStyle(r) {
      const c = this.stageColor(r.task);
      const open = !r.done && r.deadline == null;
      return {
        left: this.x(r.start) + 'px',
        width: Math.max(this.px * 0.6, (r.end - r.start + 1) * this.px) + 'px',
        background: open ? `linear-gradient(90deg, ${c}cc 70%, ${c}22)` : c + (r.done ? '66' : 'cc'),
      };
    },
    taskTip(r) {
      const fim = r.done ? 'concluída ' + fmtDay(r.end) : (r.deadline != null ? 'prazo ' + fmtDay(r.deadline) : 'em aberto');
      return `${this.taskTitle(r.task)}\n${r.task[this.statusKey] || ''} · criada ${fmtDay(r.start)} · ${fim}`;
    },
    taskTitle(t) {
      const key = (this.board.card && this.board.card.title) || 'titulo';
      return t[key] || t.titulo || t.id;
    },
  },
};
</script>
