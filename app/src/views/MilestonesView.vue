<template>
  <div class="thin-scroll h-full overflow-y-auto">
    <!-- ── LISTA ─────────────────────────────────────────────────────────── -->
    <div v-if="!current" class="mx-auto max-w-[1100px] p-5">
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <div class="flex rounded-md border border-ink-500 p-0.5">
          <button
            v-for="f in statusFilters"
            :key="f.value"
            type="button"
            class="rounded px-2.5 py-1 text-[12px] transition-colors"
            :class="statusFilter === f.value ? 'bg-ink-600 text-txt' : 'text-faint hover:text-muted'"
            @click="statusFilter = f.value"
          >{{ f.label }} <span class="text-faint">{{ countBy(f.value) }}</span></button>
        </div>
        <div class="flex-1"></div>
        <button
          class="flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[13px] font-medium text-ink-900 hover:brightness-110"
          @click="startCreate"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" class="h-4 w-4"><path d="M10 4v12M4 10h12" stroke-linecap="round" /></svg>
          Novo milestone
        </button>
      </div>

      <!-- criação rápida -->
      <div v-if="creating" class="mb-3 flex items-center gap-2 rounded-lg border border-accent/50 bg-ink-850 p-3">
        <input
          ref="newTitle"
          v-model="newTitle"
          class="field flex-1"
          placeholder="Nome do milestone (ex.: Módulo Fiscal, Importação de XML…)"
          @keydown.enter.prevent="create"
          @keydown.esc="creating = false"
        />
        <DatePicker class="w-44" :value="ymdToPicker(newPrazo)" :with-time="false" placeholder="Prazo" @input="(v) => (newPrazo = pickerToYmd(v))" />
        <button class="h-8 rounded-md px-3 text-[13px] text-muted hover:bg-ink-700" @click="creating = false">Cancelar</button>
        <button
          class="h-8 rounded-md bg-accent px-3 text-[13px] font-medium text-ink-900 hover:brightness-110 disabled:opacity-50"
          :disabled="!newTitle.trim() || busy"
          @click="create"
        >Criar</button>
      </div>

      <div v-if="!milestones.length && !creating" class="mt-16 text-center">
        <div class="text-[14px] text-muted">Nenhum milestone ainda.</div>
        <div class="mx-auto mt-1 max-w-md text-[12.5px] text-faint">
          Milestones agrupam tarefas em metas maiores (um módulo, uma funcionalidade, uma entrega) com prazo
          e acompanham o % de conclusão.
        </div>
      </div>

      <div v-else class="space-y-2">
        <button
          v-for="m in visibleList"
          :key="m.id"
          type="button"
          class="group flex w-full items-center gap-4 rounded-lg border border-ink-500 bg-ink-850 px-4 py-3 text-left transition-colors hover:border-ink-line hover:bg-ink-800"
          @click="selectedId = m.id"
        >
          <span class="h-8 w-1 flex-shrink-0 rounded-full" :style="{ background: m.cor || statusMeta(m.status).color }"></span>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="truncate text-[14px] font-medium text-txt">{{ m.titulo }}</span>
              <span class="pill flex-shrink-0" :style="statusPill(m.status)">{{ statusMeta(m.status).label }}</span>
            </div>
            <div class="mt-1 flex items-center gap-3 text-[12px] text-faint">
              <span v-if="m.inicio || m.prazo">{{ dateRange(m) }}</span>
              <span v-if="deadline(m)" :class="deadlineClass(m)">{{ deadlineText(m) }}</span>
              <span v-if="m.responsavel">{{ userName(m.responsavel) }}</span>
            </div>
          </div>
          <div class="w-56 flex-shrink-0">
            <div class="mb-1 flex items-baseline justify-between text-[12px]">
              <span class="text-faint">{{ prog(m.id).done }}/{{ prog(m.id).total }} tarefas</span>
              <span class="font-medium text-txt">{{ prog(m.id).pct }}%</span>
            </div>
            <ProgressBar :segments="prog(m.id).byGroup" :total="prog(m.id).total" />
          </div>
        </button>
        <div v-if="milestones.length && !visibleList.length" class="py-8 text-center text-[12.5px] text-faint">Nenhum milestone neste status.</div>
      </div>
    </div>

    <!-- ── DETALHE ───────────────────────────────────────────────────────── -->
    <div v-else class="mx-auto flex max-w-[1200px] gap-6 p-5">
      <div class="min-w-0 flex-1">
        <button class="mb-3 flex items-center gap-1 text-[12.5px] text-faint hover:text-muted" @click="selectedId = null">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-4 w-4"><path d="M12 5l-5 5 5 5" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Milestones
        </button>
        <input
          v-model="draft.titulo"
          class="w-full bg-transparent text-[22px] font-semibold text-txt outline-none placeholder:text-faint"
          placeholder="Sem título"
          @blur="saveField('titulo')"
          @keydown.enter.prevent="$event.target.blur()"
        />
        <textarea
          v-model="draft.descricao"
          rows="3"
          class="mt-2 w-full resize-y rounded-md border border-transparent bg-transparent px-0 py-1 text-[13.5px] leading-relaxed text-muted outline-none placeholder:text-faint hover:border-ink-500 focus:border-ink-500 focus:px-2"
          placeholder="Descrição: objetivo, escopo, critério de pronto…"
          @blur="saveField('descricao')"
        ></textarea>

        <!-- tarefas do milestone, agrupadas pelos grupos macro do board -->
        <div class="mt-5 flex flex-wrap items-center gap-2">
          <h2 class="text-[13px] font-medium text-muted">Tarefas</h2>
          <span class="rounded bg-ink-700 px-1.5 py-0.5 text-[11px] text-faint">{{ linkedTasks.length }}</span>
          <div class="flex-1"></div>
          <Dropdown
            :value="null"
            :options="linkableOptions"
            placeholder="Vincular tarefa existente…"
            :search-threshold="0"
            class="w-60 max-w-full"
            @input="linkTask"
          />
          <button
            class="btn-secondary whitespace-nowrap"
            @click="$emit('create-task', { [propKey]: current.id })"
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" class="h-4 w-4"><path d="M10 4v12M4 10h12" stroke-linecap="round" /></svg>
            Nova tarefa
          </button>
        </div>

        <div v-if="!linkedTasks.length" class="mt-3 rounded-lg border border-dashed border-ink-500 py-8 text-center text-[12.5px] text-faint">
          Nenhuma tarefa vinculada. Vincule uma existente ou crie uma nova.
        </div>
        <div v-for="g in tasksByGroup" :key="g.id" class="mt-3">
          <div class="mb-1 flex items-center gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-faint">
            <span class="h-2 w-2 rounded-full" :style="{ background: g.color }"></span>
            {{ g.label }} <span class="font-normal">{{ g.tasks.length }}</span>
          </div>
          <div class="overflow-hidden rounded-lg border border-ink-500">
            <div
              v-for="t in g.tasks"
              :key="t.id"
              class="group/t flex cursor-pointer items-center gap-3 border-b border-ink-500/50 bg-ink-850 px-3 py-2 last:border-b-0 hover:bg-ink-800"
              @click="$emit('open', t)"
            >
              <span class="h-2 w-2 flex-shrink-0 rounded-full" :style="{ background: stageColor(t[statusKey]) }"></span>
              <span class="min-w-0 flex-1 truncate text-[13px] text-txt">{{ taskTitle(t) }}</span>
              <span class="flex-shrink-0 text-[12px] text-faint">{{ t[statusKey] }}</span>
              <button
                class="icon-btn h-6 w-6 flex-shrink-0 opacity-0 group-hover/t:opacity-100"
                title="Desvincular do milestone"
                @click.stop="unlinkTask(t)"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" class="h-3.5 w-3.5"><path d="M6 6l8 8M14 6l-8 8" stroke-linecap="round" /></svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- painel de propriedades -->
      <aside class="w-72 flex-shrink-0 space-y-4 pt-9">
        <div class="rounded-lg border border-ink-500 bg-ink-850 p-4">
          <div class="flex items-baseline justify-between">
            <span class="text-[12px] text-faint">Progresso</span>
            <span class="text-[22px] font-semibold text-txt">{{ currentProg.pct }}%</span>
          </div>
          <ProgressBar class="mt-2" :segments="currentProg.byGroup" :total="currentProg.total" />
          <div class="mt-3 space-y-1">
            <div v-for="b in currentProg.byGroup" :key="b.id" class="flex items-center gap-2 text-[12px]">
              <span class="h-2 w-2 rounded-full" :style="{ background: b.color }"></span>
              <span class="flex-1 text-muted">{{ b.label }}</span>
              <span class="text-faint">{{ b.count }}</span>
            </div>
          </div>
          <div class="mt-2 border-t border-ink-500 pt-2 text-[12px] text-faint">
            {{ currentProg.done }} de {{ currentProg.total }} concluídas
          </div>
        </div>

        <div class="space-y-3 rounded-lg border border-ink-500 bg-ink-850 p-4">
          <div>
            <div class="mb-1 text-[12px] text-faint">Status</div>
            <Dropdown :value="draft.status" :options="statusOptions" @input="(v) => setField('status', v)" />
          </div>
          <div>
            <div class="mb-1 text-[12px] text-faint">Responsável</div>
            <Dropdown
              :value="draft.responsavel || null"
              :options="userOptions"
              placeholder="Ninguém"
              clearable
              :search-threshold="6"
              @input="(v) => setField('responsavel', v || null)"
            />
          </div>
          <div class="grid grid-cols-1 gap-3">
            <div>
              <div class="mb-1 text-[12px] text-faint">Início</div>
              <DatePicker :value="ymdToPicker(draft.inicio)" :with-time="false" align-right placeholder="Sem data" @input="(v) => setField('inicio', pickerToYmd(v) || null)" />
            </div>
            <div>
              <div class="mb-1 text-[12px] text-faint">Prazo</div>
              <DatePicker :value="ymdToPicker(draft.prazo)" :with-time="false" align-right placeholder="Sem data" @input="(v) => setField('prazo', pickerToYmd(v) || null)" />
            </div>
          </div>
          <div v-if="deadline(current)" class="text-[12px]" :class="deadlineClass(current)">{{ deadlineText(current) }}</div>
          <div>
            <div class="mb-1.5 text-[12px] text-faint">Cor</div>
            <div class="grid grid-cols-7 gap-1.5">
              <button
                v-for="p in palette"
                :key="p.value"
                type="button"
                class="h-5 w-5 rounded-full ring-offset-2 ring-offset-ink-850 hover:ring-2 hover:ring-ink-line"
                :class="{ 'ring-2 ring-accent': draft.cor === p.value }"
                :style="{ background: p.value }"
                :title="p.name"
                @click="setField('cor', draft.cor === p.value ? null : p.value)"
              ></button>
            </div>
          </div>
        </div>

        <button
          class="w-full rounded-md border border-ink-500 px-3 py-1.5 text-[12.5px] text-faint transition-colors hover:border-red-500/50 hover:text-red-300"
          @click="confirmingDelete = true"
        >Excluir milestone</button>
      </aside>
    </div>

    <div v-if="confirmingDelete && current" class="fixed inset-0 z-40 grid place-items-center bg-black/50" @mousedown.self="confirmingDelete = false">
      <div class="w-[400px] rounded-lg border border-ink-500 bg-ink-800 p-5 shadow-xl">
        <div class="text-sm font-medium">Excluir milestone</div>
        <div class="mt-2 text-[13px] text-muted">
          Excluir <strong class="text-txt">{{ current.titulo }}</strong>?
          <template v-if="linkedTasks.length">As {{ linkedTasks.length }} tarefas vinculadas continuam existindo, só perdem o vínculo.</template>
        </div>
        <div class="mt-4 flex justify-end gap-2">
          <button class="rounded-md px-3 py-1.5 text-[13px] text-muted hover:bg-ink-700" :disabled="busy" @click="confirmingDelete = false">Cancelar</button>
          <button class="rounded-md bg-red-600 px-3 py-1.5 text-[13px] font-medium text-white hover:brightness-110 disabled:opacity-50" :disabled="busy" @click="remove">
            {{ busy ? 'Excluindo…' : 'Excluir' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { h } from 'vue';
import Dropdown from '../components/Dropdown.vue';
import DatePicker from '../components/DatePicker.vue';
import { createMilestone, updateMilestone, deleteMilestone, updateTask } from '../api';
import { PALETTE } from '../palette';
import { ymd, fmtBR, todayYMD } from '../date';
import {
  MILESTONE_STATUSES, statusMeta, groupColor, milestonePropKey, milestoneProgress, deadlineInfo, sortMilestones,
} from '../milestones';

// barra empilhada pelos grupos macro (cor do grupo, largura = fração das tarefas)
const ProgressBar = {
  props: { segments: { type: Array, default: () => [] }, total: { type: Number, default: 0 } },
  render() {
    return h('div', { class: 'flex h-1.5 w-full overflow-hidden rounded-full bg-ink-600' },
      this.total ? this.segments.filter((s) => s.count).map((s) => h('div', {
        key: s.id,
        title: `${s.label}: ${s.count}`,
        style: { width: `${(s.count / this.total) * 100}%`, background: s.color },
      })) : []);
  },
};

const EMPTY_PROG = { total: 0, done: 0, pct: 0, byGroup: [] };

export default {
  name: 'MilestonesView',
  components: { Dropdown, DatePicker, ProgressBar },
  props: {
    config: { type: Object, required: true },
    tasks: { type: Array, default: () => [] },
    milestones: { type: Array, default: () => [] },
    users: { type: Array, default: () => [] },
    focus: { type: Object, default: null }, // { id }: abre direto no detalhe
  },
  emits: ['open', 'create-task', 'changed', 'error'],
  data() {
    return {
      selectedId: null,
      statusFilter: 'ativos',
      creating: false,
      newTitle: '',
      newPrazo: '',
      busy: false,
      confirmingDelete: false,
      draft: {},
      palette: PALETTE,
      statusOptions: MILESTONE_STATUSES.map((s) => ({ value: s.value, label: s.label, color: s.color })),
      statusFilters: [
        { value: 'ativos', label: 'Ativos' },
        ...MILESTONE_STATUSES.map((s) => ({ value: s.value, label: s.label })),
        { value: 'todos', label: 'Todos' },
      ],
    };
  },
  computed: {
    board() { return this.config.board || {}; },
    statusKey() { return this.board.groupBy || 'status'; },
    propKey() { return milestonePropKey(this.config.schema); },
    progress() {
      return milestoneProgress(this.tasks, {
        propKey: this.propKey,
        doneStageIds: this.config.doneStageIds,
        statusGroups: this.board.statusGroups,
        statusKey: this.statusKey,
      });
    },
    visibleList() {
      const f = this.statusFilter;
      const list = this.milestones.filter((m) => {
        if (f === 'todos') return true;
        if (f === 'ativos') return m.status !== 'concluido' && m.status !== 'cancelado';
        return m.status === f;
      });
      return sortMilestones(list);
    },
    current() { return this.selectedId ? this.milestones.find((m) => m.id === this.selectedId) || null : null; },
    currentProg() { return this.current ? this.prog(this.current.id) : EMPTY_PROG; },
    linkedTasks() {
      if (!this.current || !this.propKey) return [];
      return this.tasks.filter((t) => t[this.propKey] === this.current.id);
    },
    tasksByGroup() {
      const groups = (this.board.statusGroups || []).filter((g) => g.id !== '__fallback');
      const stageOrder = new Map();
      const stageGroup = new Map();
      groups.forEach((g) => (g.stages || []).forEach((s) => { stageOrder.set(s.id, stageOrder.size); stageGroup.set(s.id, g.id); }));
      const out = groups.map((g) => ({
        id: g.id,
        label: g.label,
        color: groupColor(g),
        tasks: [],
      }));
      const orphan = { id: '_none', label: 'Sem status', color: '#4b4b4b', tasks: [] };
      for (const t of this.linkedTasks) {
        const slot = out.find((g) => g.id === stageGroup.get(t[this.statusKey])) || orphan;
        slot.tasks.push(t);
      }
      out.forEach((g) => g.tasks.sort((a, b) => (stageOrder.get(a[this.statusKey]) ?? 0) - (stageOrder.get(b[this.statusKey]) ?? 0)));
      return [...out, orphan].filter((g) => g.tasks.length);
    },
    // tarefas fora deste milestone (inclusive as de outro: vincular aqui move)
    linkableOptions() {
      if (!this.current) return [];
      return this.tasks
        .filter((t) => t[this.propKey] !== this.current.id)
        .map((t) => ({ value: t.id, label: this.taskTitle(t) }))
        .sort((a, b) => String(a.label).localeCompare(String(b.label), 'pt-BR'));
    },
    userOptions() { return this.users.map((u) => ({ value: u.id, label: u.nome || u.id })); },
  },
  watch: {
    focus: { immediate: true, handler(f) { if (f) this.selectedId = f.id || null; } },
    // só reinicia o rascunho ao trocar de milestone: o reload pós-save não pode
    // atropelar o campo que o usuário está digitando
    current: {
      immediate: true,
      handler(m, old) {
        if (m && old && old.id === m.id) return;
        this.draft = m ?{ titulo: m.titulo || '', descricao: m.descricao || '', status: m.status || 'planejado', responsavel: m.responsavel || null, inicio: m.inicio || null, prazo: m.prazo || null, cor: m.cor || null } : {};
      },
    },
  },
  methods: {
    statusMeta,
    prog(id) { return this.progress[id] || EMPTY_PROG; },
    countBy(f) {
      if (f === 'todos') return this.milestones.length;
      if (f === 'ativos') return this.milestones.filter((m) => m.status !== 'concluido' && m.status !== 'cancelado').length;
      return this.milestones.filter((m) => m.status === f).length;
    },
    statusPill(status) {
      const c = statusMeta(status).color;
      return { background: `${c}26`, color: c };
    },
    userName(id) {
      const u = this.users.find((x) => x.id === id);
      return u ? (u.nome || u.id) : id;
    },
    taskTitle(t) {
      const key = (this.board.card && this.board.card.title) || 'titulo';
      return t[key] || t.titulo || t.id;
    },
    stageColor(stageId) {
      for (const g of this.board.statusGroups || []) {
        const s = (g.stages || []).find((x) => x.id === stageId);
        if (s) return s.color || '#6f7787';
      }
      return '#4b4b4b';
    },
    dateRange(m) {
      const a = m.inicio ? fmtBR(m.inicio) : '…';
      const b = m.prazo ? fmtBR(m.prazo) : '…';
      return `${a} → ${b}`;
    },
    deadline(m) { return m ? deadlineInfo(m.prazo, m.status, todayYMD()) : null; },
    deadlineText(m) {
      const d = this.deadline(m);
      if (!d) return '';
      if (m.status === 'concluido' || m.status === 'cancelado') return '';
      if (d.days < 0) return `atrasado ${-d.days} dia(s)`;
      if (d.days === 0) return 'vence hoje';
      return `faltam ${d.days} dia(s)`;
    },
    deadlineClass(m) {
      const d = this.deadline(m);
      if (!d) return '';
      if (d.overdue) return 'text-red-300';
      if (d.soon) return 'text-amber-300';
      return 'text-faint';
    },
    // DatePicker trabalha com ISO local; milestone guarda YYYY-MM-DD.
    ymdToPicker(v) { return v ? `${v}T12:00:00` : ''; },
    pickerToYmd(v) { return v ? ymd(new Date(v)) : ''; },

    startCreate() {
      this.creating = true;
      this.newTitle = '';
      this.newPrazo = '';
      this.$nextTick(() => this.$refs.newTitle && this.$refs.newTitle.focus());
    },
    async create() {
      const titulo = this.newTitle.trim();
      if (!titulo || this.busy) return;
      this.busy = true;
      try {
        const res = await createMilestone({ titulo, prazo: this.newPrazo || null, status: 'planejado' });
        this.creating = false;
        this.$emit('changed', res);
        this.selectedId = res.id;
      } catch (e) {
        this.$emit('error', e.message || 'Falha ao criar milestone.');
      } finally {
        this.busy = false;
      }
    },
    setField(key, value) {
      this.draft[key] = value;
      this.saveField(key);
    },
    async saveField(key) {
      const m = this.current;
      if (!m) return;
      let v = this.draft[key];
      if (typeof v === 'string') v = v.trim();
      if (key === 'titulo' && !v) { this.draft.titulo = m.titulo; return; }
      if ((v || null) === ((key === 'descricao' ? m.descricao : m[key]) || null)) return;
      try {
        const res = await updateMilestone(m.id, { [key]: v === '' ? null : v });
        this.$emit('changed', res);
      } catch (e) {
        this.draft[key] = m[key] || (key === 'descricao' ? '' : null);
        this.$emit('error', e.message || 'Falha ao salvar milestone.');
      }
    },
    async linkTask(taskId) {
      if (!taskId || !this.current || !this.propKey) return;
      try {
        const res = await updateTask(taskId, { [this.propKey]: this.current.id });
        this.$emit('changed', res);
      } catch (e) {
        this.$emit('error', e.message || 'Falha ao vincular tarefa.');
      }
    },
    async unlinkTask(t) {
      try {
        const res = await updateTask(t.id, { [this.propKey]: null });
        this.$emit('changed', res);
      } catch (e) {
        this.$emit('error', e.message || 'Falha ao desvincular tarefa.');
      }
    },
    async remove() {
      const m = this.current;
      if (!m || this.busy) return;
      this.busy = true;
      try {
        const res = await deleteMilestone(m.id);
        this.confirmingDelete = false;
        this.selectedId = null;
        this.$emit('changed', res);
      } catch (e) {
        this.$emit('error', e.message || 'Falha ao excluir milestone.');
      } finally {
        this.busy = false;
      }
    },
  },
};
</script>
