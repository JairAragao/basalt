// reports.js: agregação do dashboard (painel fixo). Módulo puro, sem Vue/DOM.

import { milestonePropKey, groupColor } from './milestones';

// timestamp (ISO/Date) → dia LOCAL 'YYYY-MM-DD' (local-first: conta no dia que o usuário viu).
export function dayKey(value) {
  if (value == null || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// new Date('YYYY-MM-DD') parsearia em UTC; aqui é meia-noite local.
function fromKey(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addDays(key, n) {
  const d = fromKey(key);
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
}
export function diffDays(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}
function weekStart(key) {
  const dow = (fromKey(key).getDay() + 6) % 7; // 0 = segunda
  return addDays(key, -dow);
}
function monthStart(key) { return key.slice(0, 8) + '01'; }

// prop de data que serve de prazo da tarefa (preferida, senão a 1ª com nome de prazo)
export function deadlineKeyOf(schema, preferred) {
  const props = (schema && schema.properties) || {};
  const keys = Object.keys(props).filter((k) => props[k].type === 'datetime' && !props[k].auto);
  if (preferred && keys.includes(preferred)) return preferred;
  return keys.find((k) => /prazo|deadline|entrega|due/i.test(k + ' ' + (props[k].label || ''))) || null;
}

function userKeyOf(schema) {
  const props = (schema && schema.properties) || {};
  return Object.keys(props).find((k) => props[k].type === 'user' && !props[k].auto) || null;
}

// granularidade do gráfico de fluxo conforme o tamanho do período
export function flowBucket(days) {
  if (days <= 31) return 'day';
  if (days <= 182) return 'week';
  return 'month';
}

function leadAvg(list) {
  let sum = 0;
  let n = 0;
  for (const t of list) {
    const ms = new Date(t.completed_at).getTime() - new Date(t.created_at).getTime();
    if (Number.isFinite(ms) && ms >= 0) { sum += ms; n += 1; }
  }
  return n ? Math.round((sum / n / 86400000) * 10) / 10 : null;
}

/**
 * buildOverview({ tasks, schema, board, doneStageIds, milestones, users,
 *                 range:{from,to}, today, deadlineKey?, staleDays? })
 */
export function buildOverview(input) {
  const tasks = (input.tasks || []).filter(Boolean);
  const schema = input.schema || {};
  const board = input.board || {};
  const statusKey = board.groupBy || 'status';
  const done = new Set(input.doneStageIds || []);
  const users = input.users || [];
  const today = input.today || dayKey(new Date());
  const staleDays = input.staleDays || 14;
  const { from, to } = input.range;
  const days = diffDays(from, to) + 1;
  const prevFrom = addDays(from, -days);
  const prevTo = addDays(from, -1);
  const between = (k, a, b) => k != null && k >= a && k <= b;
  const dlKey = input.deadlineKey !== undefined ? input.deadlineKey : deadlineKeyOf(schema);
  const uKey = userKeyOf(schema);

  const open = tasks.filter((t) => !done.has(t[statusKey]));
  const created = tasks.filter((t) => between(dayKey(t.created_at), from, to));
  const completed = tasks.filter((t) => between(dayKey(t.completed_at), from, to));
  const createdPrev = tasks.filter((t) => between(dayKey(t.created_at), prevFrom, prevTo));
  const completedPrev = tasks.filter((t) => between(dayKey(t.completed_at), prevFrom, prevTo));

  const deadlineOf = (t) => (dlKey ? dayKey(t[dlKey]) : null);
  const overdue = open
    .filter((t) => { const d = deadlineOf(t); return d && d < today; })
    .map((t) => ({ task: t, deadline: deadlineOf(t), late: diffDays(deadlineOf(t), today) }))
    .sort((a, b) => b.late - a.late);
  const dueSoon = open.filter((t) => { const d = deadlineOf(t); return d && d >= today && diffDays(today, d) <= 7; }).length;
  const stale = open
    .map((t) => ({ task: t, idle: diffDays(dayKey(t.updated_at || t.created_at) || today, today) }))
    .filter((r) => r.idle >= staleDays)
    .sort((a, b) => b.idle - a.idle);

  // fluxo: entradas × saídas por balde
  const bucket = flowBucket(days);
  const bucketOf = (k) => (bucket === 'day' ? k : bucket === 'week' ? weekStart(k) : monthStart(k));
  const labels = [];
  for (let k = bucketOf(from); k <= to;) {
    labels.push(k);
    if (bucket === 'day') k = addDays(k, 1);
    else if (bucket === 'week') k = addDays(k, 7);
    else { const d = fromKey(k); k = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 1)); }
  }
  const idx = new Map(labels.map((l, i) => [l, i]));
  const flowIn = labels.map(() => 0);
  const flowOut = labels.map(() => 0);
  created.forEach((t) => { const i = idx.get(bucketOf(dayKey(t.created_at))); if (i != null) flowIn[i] += 1; });
  completed.forEach((t) => { const i = idx.get(bucketOf(dayKey(t.completed_at))); if (i != null) flowOut[i] += 1; });

  // status (grupo macro) × etapa: retrato atual
  const overdueIds = new Set(overdue.map((r) => r.task.id));
  const known = new Set();
  const byGroup = (board.statusGroups || []).map((g) => {
    const stages = (g.stages || []).map((s) => {
      known.add(s.id);
      const list = tasks.filter((t) => t[statusKey] === s.id);
      return { id: s.id, label: s.label || s.id, color: s.color || '#6f7787', count: list.length, overdue: list.filter((t) => overdueIds.has(t.id)).length };
    });
    return {
      id: g.id,
      label: g.label || g.id,
      color: groupColor(g),
      done: g.id === board.doneGroupId,
      count: stages.reduce((a, s) => a + s.count, 0),
      stages,
    };
  });
  // grupo interno (ex.: __fallback) só aparece se tiver tarefa
  const visibleGroups = byGroup.filter((g) => !String(g.id).startsWith('__') || g.count);
  const orphan = tasks.filter((t) => !known.has(t[statusKey])).length;

  // milestones ativos com progresso
  const msKey = milestonePropKey(schema);
  const allMs = input.milestones || [];
  const msRows = allMs
    .filter((m) => m.status !== 'concluido' && m.status !== 'cancelado')
    .map((m) => {
      const list = msKey ? tasks.filter((t) => t[msKey] === m.id) : [];
      const doneN = list.filter((t) => done.has(t[statusKey])).length;
      const daysLeft = m.prazo ? diffDays(today, m.prazo) : null;
      return {
        milestone: m,
        total: list.length,
        done: doneN,
        pct: list.length ? Math.round((doneN / list.length) * 100) : 0,
        daysLeft,
        overdue: daysLeft != null && daysLeft < 0,
        lateTasks: list.filter((t) => overdueIds.has(t.id)).length,
      };
    })
    .sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));

  // responsável: abertas e atrasadas por pessoa
  let byUser = null;
  if (uKey) {
    const rows = new Map();
    for (const t of open) {
      const ids = String(t[uKey] || '').split(';').map((s) => s.trim()).filter(Boolean);
      for (const id of ids.length ? ids : ['']) {
        if (!rows.has(id)) {
          const u = users.find((x) => x.id === id);
          rows.set(id, { id, name: id ? (u ? u.nome || u.id : id) : 'Sem responsável', open: 0, overdue: 0 });
        }
        const r = rows.get(id);
        r.open += 1;
        if (overdueIds.has(t.id)) r.overdue += 1;
      }
    }
    byUser = [...rows.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
  }

  return {
    period: { from, to, days, prevFrom, prevTo },
    deadlineKey: dlKey,
    kpis: {
      open: open.length,
      created: created.length,
      createdPrev: createdPrev.length,
      completed: completed.length,
      completedPrev: completedPrev.length,
      net: created.length - completed.length,
      overdue: overdue.length,
      dueSoon,
      stale: stale.length,
      leadTime: leadAvg(completed),
      leadTimePrev: leadAvg(completedPrev),
    },
    flow: { bucket, labels, in: flowIn, out: flowOut },
    byGroup: visibleGroups,
    orphan,
    milestones: {
      active: msRows.length,
      overdue: msRows.filter((r) => r.overdue).length,
      concluded: allMs.filter((m) => m.status === 'concluido').length,
      rows: msRows,
      openWithout: msKey ? open.filter((t) => !t[msKey]).length : open.length,
    },
    overdue,
    stale,
    staleDays,
    byUser,
  };
}
