import { describe, it, expect } from 'vitest';
import { milestonePropKey, milestoneProgress, deadlineInfo, sortMilestones } from './milestones';

const statusGroups = [
  { id: 'todo', label: 'A fazer', stages: [{ id: 'Backlog', color: '#999' }] },
  { id: 'doing', label: 'Fazendo', stages: [{ id: 'Dev', color: '#e88' }] },
  { id: 'done', label: 'Feito', stages: [{ id: 'Pronto', color: '#4c7' }, { id: 'Recusado', color: '#e05' }] },
];

describe('milestones', () => {
  it('acha a prop de vínculo pelo tipo, não pelo nome', () => {
    expect(milestonePropKey({ properties: { titulo: { type: 'string' }, meta: { type: 'milestone' } } })).toBe('meta');
    expect(milestonePropKey({ properties: {} })).toBeNull();
  });

  it('progresso = concluídas / vinculadas, com quebra por grupo', () => {
    const tasks = [
      { id: 'a', status: 'Backlog', meta: 'M-1' },
      { id: 'b', status: 'Dev', meta: 'M-1' },
      { id: 'c', status: 'Pronto', meta: 'M-1' },
      { id: 'd', status: 'Pronto', meta: 'M-2' },
      { id: 'e', status: 'Pronto' },
    ];
    const p = milestoneProgress(tasks, { propKey: 'meta', doneStageIds: ['Pronto', 'Recusado'], statusGroups });
    expect(p['M-1']).toMatchObject({ total: 3, done: 1, pct: 33 });
    expect(p['M-1'].byGroup.map((g) => g.count)).toEqual([1, 1, 1]);
    expect(p['M-2'].pct).toBe(100);
    expect(p['M-3']).toBeUndefined();
  });

  it('prazo: atrasado só quando aberto', () => {
    expect(deadlineInfo('2026-12-01', 'em_andamento', '2026-12-09')).toMatchObject({ days: -8, overdue: true });
    expect(deadlineInfo('2026-12-01', 'concluido', '2026-12-09').overdue).toBe(false);
    expect(deadlineInfo('2026-12-12', 'planejado', '2026-12-09')).toMatchObject({ days: 3, soon: true });
    expect(deadlineInfo('', 'planejado', '2026-12-09')).toBeNull();
  });

  it('ordena ativos primeiro e por prazo mais próximo', () => {
    const out = sortMilestones([
      { id: 'c', status: 'concluido', prazo: '2026-01-01' },
      { id: 'p2', status: 'planejado' },
      { id: 'p1', status: 'planejado', prazo: '2027-01-01' },
      { id: 'e', status: 'em_andamento', prazo: '2027-06-01' },
    ]);
    expect(out.map((m) => m.id)).toEqual(['e', 'p1', 'p2', 'c']);
  });
});
