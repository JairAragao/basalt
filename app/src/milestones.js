// milestones.js: cálculo puro de progresso/prazo dos milestones (sem Vue).

export const MILESTONE_STATUSES = [
  { value: 'planejado', label: 'Planejado', color: '#9b9b9b' },
  { value: 'em_andamento', label: 'Em andamento', color: '#e8873a' },
  { value: 'concluido', label: 'Concluído', color: '#4caf72' },
  { value: 'cancelado', label: 'Cancelado', color: '#e0566b' },
];
const STATUS_ORDER = { em_andamento: 0, planejado: 1, concluido: 2, cancelado: 3 };

export function statusMeta(value) {
  return MILESTONE_STATUSES.find((s) => s.value === value) || MILESTONE_STATUSES[0];
}

// Chave da prop de vínculo: a 1ª de type 'milestone' (sobrevive a rename da prop).
export function milestonePropKey(schema) {
  const props = (schema && schema.properties) || {};
  return Object.keys(props).find((k) => props[k] && props[k].type === 'milestone') || null;
}

// { [milestoneId]: { total, done, pct, byGroup:[{id,label,color,count}] } }
// byGroup segue a ordem dos grupos macro do board (barra empilhada).
export function milestoneProgress(tasks, { propKey, doneStageIds, statusGroups, statusKey = 'status' }) {
  const done = new Set(doneStageIds || []);
  const stageToGroup = new Map();
  const groups = (statusGroups || []).filter((g) => g && g.id !== '__fallback');
  groups.forEach((g) => (g.stages || []).forEach((s) => stageToGroup.set(s.id, g.id)));
  const out = {};
  if (!propKey) return out;
  for (const t of tasks || []) {
    const mid = t && t[propKey];
    if (!mid) continue;
    if (!out[mid]) {
      out[mid] = {
        total: 0,
        done: 0,
        pct: 0,
        byGroup: groups.map((g) => ({ id: g.id, label: g.label, color: groupColor(g), count: 0 })),
      };
    }
    const p = out[mid];
    p.total += 1;
    if (done.has(t[statusKey])) p.done += 1;
    const gid = stageToGroup.get(t[statusKey]);
    const slot = p.byGroup.find((b) => b.id === gid);
    if (slot) slot.count += 1;
  }
  for (const p of Object.values(out)) p.pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  return out;
}

// cor do grupo = cor da 1ª etapa (no grupo de conclusão a última costuma ser "Recusado")
export function groupColor(g) {
  const s = (g.stages || []).find((x) => x && x.color);
  return s ? s.color : '#6f7787';
}

// Prazo relativo a hoje (YYYY-MM-DD). Milestone concluído/cancelado nunca atrasa.
export function deadlineInfo(prazo, status, todayYmd) {
  if (!prazo) return null;
  const a = Date.UTC(...ymdParts(todayYmd));
  const b = Date.UTC(...ymdParts(prazo));
  const days = Math.round((b - a) / 86400000);
  const closed = status === 'concluido' || status === 'cancelado';
  return { days, overdue: !closed && days < 0, soon: !closed && days >= 0 && days <= 7 };
}

function ymdParts(s) {
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return [y, m - 1, d];
}

// Ativos primeiro (em andamento › planejado › concluído › cancelado), depois prazo mais perto.
export function sortMilestones(list) {
  return (list || []).slice().sort((a, b) => {
    const s = (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
    if (s) return s;
    if (a.prazo && b.prazo && a.prazo !== b.prazo) return a.prazo < b.prazo ? -1 : 1;
    if (a.prazo && !b.prazo) return -1;
    if (!a.prazo && b.prazo) return 1;
    return String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt-BR');
  });
}
