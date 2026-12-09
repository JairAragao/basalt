<template>
  <div class="thin-scroll h-full overflow-y-auto">
    <div class="mx-auto max-w-[1320px] space-y-4 p-5">
      <!-- período -->
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[12.5px] text-faint">
          {{ fmt(o.period.from) }} a {{ fmt(o.period.to) }}
          <span class="text-faint/70">· comparando com {{ fmt(o.period.prevFrom) }} a {{ fmt(o.period.prevTo) }}</span>
        </span>
        <div class="flex-1"></div>
        <div class="flex rounded-md border border-ink-500 p-0.5">
          <button
            v-for="r in quickRanges"
            :key="r.value"
            type="button"
            class="rounded px-2.5 py-1 text-[12px] transition-colors"
            :class="rangeMode === r.value ? 'bg-ink-600 text-txt' : 'text-faint hover:text-muted'"
            @click="setRangeMode(r.value)"
          >{{ r.label }}</button>
        </div>
        <DateRangePicker v-if="rangeMode === 'custom'" class="w-60" :from="customFrom" :to="customTo" @change="onCustomRange" />
      </div>

      <div v-if="!doneConfigured" class="flex flex-wrap items-center gap-3 rounded-lg border border-accent/40 bg-accent/10 p-3 text-[12px] text-muted">
        <span>Sem grupo de conclusão definido: saídas, lead time e progresso ficam zerados. Ajuste em Configurações &gt; Status.</span>
        <button class="rounded-md bg-accent px-2.5 py-1 font-medium text-ink-900 hover:brightness-110" @click="$emit('open-settings')">Abrir</button>
      </div>

      <!-- KPIs -->
      <div class="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        <div v-for="k in kpis" :key="k.label" class="dash-card flex flex-col gap-1 !py-3.5">
          <div class="flex items-center gap-1.5 text-[11.5px] font-medium text-faint">
            <span class="h-1.5 w-1.5 rounded-full" :style="{ background: k.dot }"></span>{{ k.label }}
          </div>
          <div class="text-[26px] font-semibold leading-tight tabular-nums" :class="k.valueClass || 'text-txt'">{{ k.value }}</div>
          <div class="truncate text-[11.5px]" :class="k.subClass || 'text-faint'" :title="k.sub">{{ k.sub }}</div>
        </div>
      </div>

      <div class="grid gap-4 xl:grid-cols-3">
        <!-- fluxo -->
        <section class="dash-card xl:col-span-2">
          <header class="dash-head">
            <h2>Entradas e saídas</h2>
            <span class="text-faint">por {{ bucketLabel }}</span>
            <div class="flex-1"></div>
            <span class="legend"><i class="bg-sky-400/80"></i>Entradas {{ o.kpis.created }}</span>
            <span class="legend"><i class="bg-emerald-400/80"></i>Saídas {{ o.kpis.completed }}</span>
          </header>
          <div class="relative mt-3 flex h-48 items-end gap-[3px] border-b border-ink-500/70 pb-px">
            <div
              v-for="(l, i) in o.flow.labels"
              :key="l"
              class="group/b relative flex h-full flex-1 items-end justify-center gap-px rounded-sm hover:bg-ink-700/40"
              :title="flowTip(i)"
            >
              <div class="w-1/2 max-w-[14px] rounded-t-sm bg-sky-400/80 transition-[height]" :style="{ height: barH(o.flow.in[i]) }"></div>
              <div class="w-1/2 max-w-[14px] rounded-t-sm bg-emerald-400/80 transition-[height]" :style="{ height: barH(o.flow.out[i]) }"></div>
            </div>
            <div v-if="!flowMax" class="absolute inset-0 grid place-items-center text-[12.5px] text-faint">Sem movimento no período.</div>
          </div>
          <div class="mt-1.5 flex gap-[3px]">
            <div v-for="(l, i) in o.flow.labels" :key="'x' + l" class="flex-1 overflow-visible whitespace-nowrap text-center text-[10.5px] text-faint">
              {{ i % labelEvery === 0 ? tickLabel(l) : '' }}
            </div>
          </div>
        </section>

        <!-- milestones -->
        <section class="dash-card flex flex-col">
          <header class="dash-head">
            <h2>Milestones</h2>
            <div class="flex-1"></div>
            <button class="text-[12px] text-faint hover:text-accent" @click="$emit('open-milestone', null)">ver todos</button>
          </header>
          <div class="mt-3 grid grid-cols-3 gap-2 text-center">
            <div class="mini-stat"><b>{{ o.milestones.active }}</b><span>ativos</span></div>
            <div class="mini-stat" :class="o.milestones.overdue ? '!border-red-500/40 !bg-red-500/10' : ''"><b :class="o.milestones.overdue ? 'text-red-300' : ''">{{ o.milestones.overdue }}</b><span>atrasados</span></div>
            <div class="mini-stat"><b>{{ o.milestones.concluded }}</b><span>concluídos</span></div>
          </div>
          <div v-if="!o.milestones.rows.length" class="grid flex-1 place-items-center py-6 text-center text-[12.5px] text-faint">
            Nenhum milestone ativo.
          </div>
          <div v-else class="thin-scroll -mx-1 mt-3 max-h-56 flex-1 space-y-0.5 overflow-y-auto px-1">
            <button
              v-for="r in o.milestones.rows"
              :key="r.milestone.id"
              type="button"
              class="block w-full rounded-md px-2 py-1.5 text-left hover:bg-ink-700/60"
              @click="$emit('open-milestone', r.milestone.id)"
            >
              <div class="flex items-center gap-2">
                <span class="h-2.5 w-2.5 flex-shrink-0 rounded-sm" :style="{ background: msColor(r.milestone) }"></span>
                <span class="min-w-0 flex-1 truncate text-[13px] text-txt">{{ r.milestone.titulo }}</span>
                <span class="flex-shrink-0 rounded px-1.5 text-[11px]" :class="deadlineClass(r)">{{ deadlineText(r) }}</span>
              </div>
              <div class="mt-1.5 flex items-center gap-2 pl-[18px]">
                <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-600">
                  <div class="h-full rounded-full" :style="{ width: r.pct + '%', background: msColor(r.milestone) }"></div>
                </div>
                <span class="w-9 flex-shrink-0 text-right text-[11px] tabular-nums text-muted">{{ r.pct }}%</span>
                <span class="w-11 flex-shrink-0 text-right text-[11px] tabular-nums text-faint">{{ r.done }}/{{ r.total }}</span>
              </div>
              <div v-if="r.lateTasks" class="mt-0.5 pl-[18px] text-[11px] text-red-300">{{ r.lateTasks }} tarefa(s) com prazo vencido</div>
            </button>
          </div>
          <div class="mt-2 border-t border-ink-500/60 pt-2 text-[11.5px] text-faint">{{ o.milestones.openWithout }} tarefa(s) abertas sem milestone</div>
        </section>
      </div>

      <div class="grid gap-4 xl:grid-cols-3">
        <!-- status × etapa -->
        <section class="dash-card xl:col-span-2">
          <header class="dash-head">
            <h2>Por status e etapa</h2>
            <span class="text-faint">retrato de agora · {{ tasks.length }} tarefas</span>
          </header>
          <div class="mt-3 space-y-4">
            <div v-for="g in o.byGroup" :key="g.id">
              <div class="flex items-baseline gap-2">
                <span class="h-2 w-2 rounded-full" :style="{ background: g.color }"></span>
                <span class="text-[13px] font-medium text-txt">{{ g.label }}</span>
                <span v-if="g.done" class="text-[11px] text-faint">acumulado</span>
                <div class="flex-1"></div>
                <span class="text-[15px] font-semibold tabular-nums text-txt">{{ g.count }}</span>
                <span class="w-10 text-right text-[11px] tabular-nums text-faint">{{ pctOf(g.count, tasks.length) }}%</span>
              </div>
              <div class="mt-1.5 flex h-2 overflow-hidden rounded-full bg-ink-700">
                <div
                  v-for="s in g.stages"
                  :key="s.id"
                  class="h-full border-r border-ink-850 last:border-r-0"
                  :style="{ width: pctOf(s.count, g.count) + '%', background: s.color }"
                  :title="`${s.label}: ${s.count}`"
                ></div>
              </div>
              <div class="mt-2 flex flex-wrap gap-1.5">
                <span
                  v-for="s in g.stages"
                  :key="'c' + s.id"
                  class="flex items-center gap-1.5 rounded-md border border-ink-500/70 bg-ink-800/60 px-2 py-0.5 text-[11.5px]"
                  :class="s.count ? 'text-muted' : 'text-faint/60'"
                >
                  <span class="h-1.5 w-1.5 rounded-full" :style="{ background: s.color }"></span>
                  {{ s.label }}
                  <b class="font-semibold tabular-nums" :class="s.count ? 'text-txt' : ''">{{ s.count }}</b>
                  <span v-if="s.overdue" class="text-red-300" :title="s.overdue + ' com prazo vencido'">· {{ s.overdue }}!</span>
                </span>
              </div>
            </div>
            <div v-if="o.orphan" class="text-[11.5px] text-faint">{{ o.orphan }} tarefa(s) com status fora do board.</div>
          </div>
        </section>

        <!-- atenção -->
        <section class="dash-card flex flex-col">
          <header class="dash-head">
            <h2>Precisa de atenção</h2>
          </header>
          <div class="mt-3 flex rounded-md border border-ink-500 p-0.5 text-[12px]">
            <button type="button" class="flex-1 rounded px-2 py-1" :class="tab === 'overdue' ? 'bg-ink-600 text-txt' : 'text-faint hover:text-muted'" @click="tab = 'overdue'">
              Atrasadas <span :class="o.kpis.overdue ? 'text-red-300' : ''">{{ o.kpis.overdue }}</span>
            </button>
            <button type="button" class="flex-1 rounded px-2 py-1" :class="tab === 'stale' ? 'bg-ink-600 text-txt' : 'text-faint hover:text-muted'" @click="tab = 'stale'">
              Paradas +{{ o.staleDays }}d <span>{{ o.kpis.stale }}</span>
            </button>
          </div>
          <div v-if="tab === 'overdue' && !o.deadlineKey" class="grid flex-1 place-items-center py-6 text-center text-[12.5px] text-faint">
            Nenhuma propriedade de prazo (data) no schema.
          </div>
          <div v-else-if="!attention.length" class="grid flex-1 place-items-center py-6 text-center text-[12.5px] text-faint">
            {{ tab === 'overdue' ? 'Nada atrasado.' : 'Nada parado.' }}
          </div>
          <div v-else class="thin-scroll -mx-1 mt-2 max-h-72 flex-1 overflow-y-auto px-1">
            <button
              v-for="r in attention"
              :key="r.task.id"
              type="button"
              class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left hover:bg-ink-700/60"
              @click="$emit('open', r.task)"
            >
              <span class="h-2 w-2 flex-shrink-0 rounded-full" :style="{ background: stageColor(r.task) }" :title="r.task[statusKey]"></span>
              <span class="min-w-0 flex-1 truncate text-[12.5px] text-muted">{{ taskTitle(r.task) }}</span>
              <span class="flex-shrink-0 text-[11px] tabular-nums" :class="tab === 'overdue' ? 'text-red-300' : 'text-amber-300/90'">
                {{ tab === 'overdue' ? r.late + 'd' : r.idle + 'd' }}
              </span>
            </button>
          </div>
          <div class="mt-2 border-t border-ink-500/60 pt-2 text-[11.5px] text-faint">
            {{ tab === 'overdue' ? `${o.kpis.dueSoon} vencem nos próximos 7 dias` : 'sem edição há mais de ' + o.staleDays + ' dias' }}
          </div>
        </section>
      </div>

      <!-- responsáveis -->
      <section v-if="o.byUser && o.byUser.length" class="dash-card">
        <header class="dash-head">
          <h2>Abertas por responsável</h2>
          <div class="flex-1"></div>
          <span class="legend"><i class="bg-muted/70"></i>abertas</span>
          <span class="legend"><i class="bg-red-400"></i>atrasadas</span>
        </header>
        <div class="mt-3 grid gap-x-8 gap-y-2 md:grid-cols-2 xl:grid-cols-3">
          <div v-for="u in o.byUser" :key="u.id" class="flex items-center gap-2">
            <span class="w-32 flex-shrink-0 truncate text-[12.5px]" :class="u.id ? 'text-muted' : 'italic text-faint'">{{ u.name }}</span>
            <div class="flex h-2 flex-1 overflow-hidden rounded-full bg-ink-700">
              <div class="h-full bg-red-400" :style="{ width: pctOf(u.overdue, userMax) + '%' }"></div>
              <div class="h-full bg-muted/60" :style="{ width: pctOf(u.open - u.overdue, userMax) + '%' }"></div>
            </div>
            <span class="w-8 text-right text-[12px] font-semibold tabular-nums text-txt">{{ u.open }}</span>
            <span class="w-8 text-right text-[11px] tabular-nums" :class="u.overdue ? 'text-red-300' : 'text-faint/50'">{{ u.overdue }}</span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script>
import { unref } from 'vue';
import DateRangePicker from '../components/DateRangePicker.vue';
import { buildOverview, dayKey, deadlineKeyOf } from '../reports';
import { statusMeta } from '../milestones';

const rangeKey = 'basalt.dashRange';
const rangeModes = ['7', '30', '90', '365', 'all', 'custom'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export default {
  name: 'DashboardView',
  components: { DateRangePicker },
  inject: { injectedMilestones: { from: 'basaltMilestones', default: null } },
  props: {
    config: { type: Object, required: true },
    tasks: { type: Array, default: () => [] },
    users: { type: Array, default: () => [] },
  },
  emits: ['open-settings', 'open', 'open-milestone'],
  data() {
    return {
      rangeMode: '30',
      customFrom: '',
      customTo: '',
      tab: 'overdue',
      quickRanges: [
        { value: '7', label: '7d' },
        { value: '30', label: '30d' },
        { value: '90', label: '90d' },
        { value: '365', label: '1 ano' },
        { value: 'all', label: 'Tudo' },
        { value: 'custom', label: 'Período' },
      ],
    };
  },
  computed: {
    schema() { return this.config.schema || {}; },
    board() { return this.config.board || {}; },
    statusKey() { return this.board.groupBy || 'status'; },
    doneConfigured() { return !!this.board.doneGroupId; },
    today() { return dayKey(new Date()); },
    range() {
      const today = this.today;
      if (this.rangeMode === 'custom') {
        let from = this.customFrom || today;
        let to = this.customTo || today;
        if (from > to) [from, to] = [to, from];
        return { from, to };
      }
      if (this.rangeMode === 'all') {
        let min = today;
        for (const t of this.tasks) {
          const k = dayKey(t && t.created_at);
          if (k && k < min) min = k;
        }
        return { from: min, to: today };
      }
      const d = new Date();
      d.setDate(d.getDate() - ((parseInt(this.rangeMode, 10) || 30) - 1));
      return { from: dayKey(d), to: today };
    },
    // mesmo prazo escolhido na Timeline, se houver
    deadlineKey() {
      let pref = null;
      try { pref = (JSON.parse(localStorage.getItem('basalt.timeline') || '{}') || {}).endProp; } catch (e) { /* ignore */ }
      return deadlineKeyOf(this.schema, pref);
    },
    o() {
      return buildOverview({
        tasks: this.tasks,
        schema: this.schema,
        board: this.board,
        doneStageIds: this.config.doneStageIds,
        milestones: unref(this.injectedMilestones) || [],
        users: this.users,
        range: this.range,
        today: this.today,
        deadlineKey: this.deadlineKey,
      });
    },
    kpis() {
      const k = this.o.kpis;
      const delta = (cur, prev, goodUp) => {
        if (prev == null || cur == null) return { sub: 'sem base anterior' };
        const d = Math.round((cur - prev) * 10) / 10;
        if (!d) return { sub: 'igual ao período anterior' };
        const good = goodUp == null ? null : (d > 0) === goodUp;
        return {
          sub: `${d > 0 ? '▲' : '▼'} ${Math.abs(d)} vs anterior (${prev})`,
          subClass: good == null ? 'text-faint' : good ? 'text-emerald-300' : 'text-red-300',
        };
      };
      return [
        { label: 'Em aberto', dot: '#a1a1aa', value: k.open, sub: `${this.o.milestones.openWithout} sem milestone` },
        { label: 'Entradas', dot: '#38bdf8', value: k.created, ...delta(k.created, k.createdPrev, null) },
        { label: 'Saídas', dot: '#34d399', value: k.completed, ...delta(k.completed, k.completedPrev, true) },
        {
          label: 'Saldo do backlog',
          dot: '#e8873a',
          value: (k.net > 0 ? '+' : '') + k.net,
          valueClass: k.net > 0 ? 'text-amber-300' : k.net < 0 ? 'text-emerald-300' : 'text-txt',
          sub: k.net > 0 ? 'entrou mais do que saiu' : k.net < 0 ? 'saiu mais do que entrou' : 'equilibrado',
        },
        {
          label: 'Atrasadas',
          dot: '#f87171',
          value: this.deadlineKey ? k.overdue : '–',
          valueClass: k.overdue ? 'text-red-300' : 'text-txt',
          sub: this.deadlineKey ? `${k.dueSoon} vencem em 7 dias` : 'sem prop de prazo',
        },
        {
          label: 'Lead time médio',
          dot: '#a78bfa',
          value: k.leadTime == null ? '–' : k.leadTime + 'd',
          ...(k.leadTime == null ? { sub: 'nenhuma saída no período' } : delta(k.leadTime, k.leadTimePrev, false)),
        },
      ];
    },
    flowMax() { return Math.max(0, ...this.o.flow.in, ...this.o.flow.out); },
    bucketLabel() { return { day: 'dia', week: 'semana', month: 'mês' }[this.o.flow.bucket]; },
    labelEvery() { return Math.max(1, Math.ceil(this.o.flow.labels.length / 12)); },
    attention() { return (this.tab === 'overdue' ? this.o.overdue : this.o.stale).slice(0, 40); },
    userMax() { return Math.max(1, ...(this.o.byUser || []).map((u) => u.open)); },
  },
  created() { this.loadPrefs(); },
  methods: {
    fmt(k) { return k ? k.slice(8, 10) + '/' + k.slice(5, 7) + '/' + k.slice(0, 4) : ''; },
    pctOf(n, total) { return total ? Math.round((n / total) * 1000) / 10 : 0; },
    barH(v) { return this.flowMax ? Math.max(v ? 3 : 0, (v / this.flowMax) * 100) + '%' : '0'; },
    tickLabel(k) {
      if (this.o.flow.bucket === 'month') return MONTHS[Number(k.slice(5, 7)) - 1];
      return k.slice(8, 10) + '/' + k.slice(5, 7);
    },
    flowTip(i) {
      const k = this.o.flow.labels[i];
      const head = this.o.flow.bucket === 'week' ? 'Semana de ' + this.fmt(k) : this.o.flow.bucket === 'month' ? MONTHS[Number(k.slice(5, 7)) - 1] + ' ' + k.slice(0, 4) : this.fmt(k);
      return `${head}\nEntradas: ${this.o.flow.in[i]}\nSaídas: ${this.o.flow.out[i]}`;
    },
    msColor(m) { return m.cor || statusMeta(m.status).color; },
    deadlineText(r) {
      if (r.daysLeft == null) return 'sem prazo';
      if (r.daysLeft < 0) return `atrasado ${-r.daysLeft}d`;
      if (r.daysLeft === 0) return 'vence hoje';
      return r.daysLeft <= 30 ? `${r.daysLeft}d` : this.fmt(r.milestone.prazo);
    },
    deadlineClass(r) {
      if (r.daysLeft == null) return 'text-faint';
      if (r.daysLeft < 0) return 'bg-red-500/15 text-red-300';
      if (r.daysLeft <= 7) return 'bg-amber-500/15 text-amber-300';
      return 'text-faint';
    },
    stageColor(t) {
      for (const g of this.board.statusGroups || []) {
        const s = (g.stages || []).find((x) => x.id === t[this.statusKey]);
        if (s) return s.color || '#6f7787';
      }
      return '#4b4b4b';
    },
    taskTitle(t) {
      const key = (this.board.card && this.board.card.title) || 'titulo';
      return t[key] || t.titulo || t.id;
    },
    loadPrefs() {
      try {
        const raw = JSON.parse(localStorage.getItem(rangeKey) || 'null');
        if (raw && rangeModes.includes(raw.mode)) {
          this.rangeMode = raw.mode;
          if (typeof raw.from === 'string') this.customFrom = raw.from;
          if (typeof raw.to === 'string') this.customTo = raw.to;
        }
      } catch (e) { /* default */ }
    },
    setRangeMode(v) {
      if (!rangeModes.includes(v)) return;
      this.rangeMode = v;
      if (v === 'custom' && !this.customFrom && !this.customTo) {
        const d = new Date();
        d.setDate(d.getDate() - 29);
        this.customFrom = dayKey(d);
        this.customTo = this.today;
      }
      this.persistRange();
    },
    onCustomRange(r) {
      this.customFrom = (r && r.from) || '';
      this.customTo = (r && r.to) || '';
      this.persistRange();
    },
    persistRange() {
      try { localStorage.setItem(rangeKey, JSON.stringify({ mode: this.rangeMode, from: this.customFrom, to: this.customTo })); } catch (e) { /* ignore */ }
    },
  },
};
</script>

<style scoped>
.dash-card {
  @apply rounded-xl border border-ink-500/80 bg-ink-850 p-4;
}
.dash-head {
  @apply flex items-baseline gap-2 text-[12px];
}
.dash-head h2 {
  @apply text-[13.5px] font-semibold text-txt;
}
.legend {
  @apply flex items-center gap-1.5 text-[11.5px] text-faint;
}
.legend i {
  @apply inline-block h-2 w-2 rounded-sm;
}
.mini-stat {
  @apply flex flex-col rounded-lg border border-ink-500/70 bg-ink-800/50 py-2;
}
.mini-stat b {
  @apply text-[18px] font-semibold tabular-nums leading-tight text-txt;
}
.mini-stat span {
  @apply text-[11px] text-faint;
}
</style>
