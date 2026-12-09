// timeline.js: geometria pura da Timeline (milestones + tarefas no eixo de dias).
// Datas viram "dia" inteiro (UTC do YYYY-MM-DD local) pra não sofrer com fuso/DST.

import { ymd } from './date';

export const ZOOMS = {
  semana: { label: 'Semana', px: 34 },
  mes: { label: 'Mês', px: 11 },
  trimestre: { label: 'Trimestre', px: 4 },
};
const DAY = 86400000;

export function dayOf(value) {
  if (!value) return null;
  const s = /^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? String(value) : ymd(new Date(value));
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY);
}

export function dateOfDay(day) { return new Date(day * DAY); }

// Barra da tarefa: criação → conclusão (fechada) ou → prazo/hoje (aberta).
export function taskSpan(task, { doneStageIds, statusKey = 'status', endProp, today }) {
  const done = new Set(doneStageIds || []).has(task[statusKey]);
  const start = dayOf(task.created_at) ?? today;
  const deadline = endProp ? dayOf(task[endProp]) : null;
  let end;
  if (done) end = dayOf(task.completed_at) ?? deadline ?? start;
  else end = deadline != null ? Math.max(deadline, today) : today;
  return {
    start: Math.min(start, end),
    end: Math.max(start, end),
    done,
    deadline,
    overdue: !done && deadline != null && deadline < today,
  };
}

// Linhas: milestone (cabeçalho do grupo) seguido das suas tarefas; por fim "Sem milestone".
export function buildRows({ milestones, tasks, propKey, doneStageIds, statusKey, endProp, today, showDone, collapsed, cap = 150, extraCap = {} }) {
  const opts = { doneStageIds, statusKey, endProp, today };
  const byMs = new Map();
  const loose = [];
  for (const t of tasks || []) {
    const mid = propKey ? t[propKey] : null;
    if (mid && milestones.some((m) => m.id === mid)) {
      if (!byMs.has(mid)) byMs.set(mid, []);
      byMs.get(mid).push(t);
    } else {
      loose.push(t);
    }
  }
  const rows = [];
  const pushTasks = (groupId, list) => {
    const spans = list
      .map((t) => ({ task: t, ...taskSpan(t, opts) }))
      .filter((r) => showDone || !r.done)
      .sort((a, b) => a.start - b.start || a.end - b.end);
    if (collapsed[groupId]) return spans.length;
    const limit = cap + (extraCap[groupId] || 0);
    spans.slice(0, limit).forEach((r) => rows.push({ kind: 'task', group: groupId, ...r }));
    if (spans.length > limit) rows.push({ kind: 'more', group: groupId, hidden: spans.length - limit });
    return spans.length;
  };
  for (const m of milestones) {
    const list = byMs.get(m.id) || [];
    const spans = list.map((t) => taskSpan(t, opts));
    const done = spans.filter((s) => s.done).length;
    const start = dayOf(m.inicio) ?? (spans.length ? Math.min(...spans.map((s) => s.start)) : dayOf(m.prazo));
    const end = dayOf(m.prazo) ?? (spans.length ? Math.max(...spans.map((s) => s.end)) : start);
    const head = {
      kind: 'milestone',
      group: m.id,
      milestone: m,
      start,
      end: start != null && end != null ? Math.max(start, end) : end,
      total: list.length,
      done,
      pct: list.length ? Math.round((done / list.length) * 100) : 0,
      hasDates: !!(m.inicio || m.prazo),
      overdue: !!m.prazo && dayOf(m.prazo) < today && m.status !== 'concluido' && m.status !== 'cancelado',
    };
    rows.push(head);
    head.visible = pushTasks(m.id, list);
  }
  if (loose.length) {
    const head = { kind: 'loose', group: '_loose', total: loose.length };
    rows.push(head);
    head.visible = pushTasks('_loose', loose);
  }
  return rows;
}

// Janela do eixo: cobre todas as barras + hoje, com folga; nunca menor que ~2 meses.
export function computeRange(rows, today, pad = 10) {
  let min = today;
  let max = today;
  for (const r of rows) {
    if (r.start != null) min = Math.min(min, r.start);
    if (r.end != null) max = Math.max(max, r.end);
  }
  min -= pad;
  max += pad;
  if (max - min < 60) max = min + 60;
  return { start: min, end: max, days: max - min + 1 };
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Marcas do cabeçalho: meses (faixa de cima) e dias/semanas (faixa de baixo).
export function headerTicks(range, zoom) {
  const months = [];
  const minor = [];
  for (let d = range.start; d <= range.end; d++) {
    const dt = dateOfDay(d);
    const dom = dt.getUTCDate();
    const dow = dt.getUTCDay();
    if (dom === 1 || d === range.start) {
      months.push({ day: d, label: `${MONTHS[dt.getUTCMonth()]} ${dt.getUTCFullYear()}` });
    }
    if (zoom === 'semana') minor.push({ day: d, label: String(dom), weekend: dow === 0 || dow === 6 });
    else if (zoom === 'mes' && dow === 1) minor.push({ day: d, label: String(dom) });
  }
  return { months, minor };
}

export function fmtDay(day) {
  if (day == null) return '';
  const dt = dateOfDay(day);
  return `${String(dt.getUTCDate()).padStart(2, '0')}/${String(dt.getUTCMonth() + 1).padStart(2, '0')}/${dt.getUTCFullYear()}`;
}
