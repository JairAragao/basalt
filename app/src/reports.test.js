import { describe, it, expect } from 'vitest';
import { dayKey, buildOverview, deadlineKeyOf, flowBucket } from './reports';

const board = {
  groupBy: 'status',
  doneGroupId: 'fim',
  statusGroups: [
    { id: 'todo', label: 'A fazer', stages: [{ id: 'Backlog', color: '#111111' }] },
    { id: 'doing', label: 'Em andamento', stages: [{ id: 'Dev', color: '#222222' }, { id: 'Teste', color: '#333333' }] },
    { id: 'fim', label: 'Concluído', stages: [{ id: 'Pronto', color: '#444444' }] },
  ],
};
const schema = {
  properties: {
    status: { type: 'enum' },
    prazo: { type: 'datetime', label: 'Prazo' },
    responsavel: { type: 'user' },
    milestone: { type: 'milestone' },
    created_at: { type: 'datetime', auto: true },
  },
};
const at = (d) => `${d}T12:00:00`;
const tasks = [
  { id: 'a', status: 'Backlog', created_at: at('2026-12-02'), updated_at: at('2026-12-02'), prazo: at('2026-12-05'), responsavel: 'u1', milestone: 'M-x' },
  { id: 'b', status: 'Dev', created_at: at('2026-11-01'), updated_at: at('2026-11-01'), responsavel: 'u1' },
  { id: 'c', status: 'Pronto', created_at: at('2026-12-01'), completed_at: at('2026-12-03'), milestone: 'M-x' },
  { id: 'd', status: 'Pronto', created_at: at('2026-11-20'), completed_at: at('2026-11-28') },
  { id: 'e', status: 'Teste', created_at: at('2026-12-08'), updated_at: at('2026-12-08'), prazo: at('2026-12-12') },
];
const base = {
  tasks, schema, board, doneStageIds: ['Pronto'], users: [{ id: 'u1', nome: 'Ana' }],
  milestones: [
    { id: 'M-x', titulo: 'X', status: 'em_andamento', prazo: '2026-12-01' },
    { id: 'M-y', titulo: 'Y', status: 'concluido' },
  ],
  range: { from: '2026-12-01', to: '2026-12-09' },
  today: '2026-12-09',
};

describe('reports', () => {
  it('dayKey ignora vazio/inválido', () => {
    expect(dayKey('')).toBeNull();
    expect(dayKey('xx')).toBeNull();
    expect(dayKey(at('2026-12-09'))).toBe('2026-12-09');
  });

  it('detecta prop de prazo e granularidade do fluxo', () => {
    expect(deadlineKeyOf(schema)).toBe('prazo');
    expect(deadlineKeyOf({ properties: { x: { type: 'string' } } })).toBeNull();
    expect([flowBucket(30), flowBucket(90), flowBucket(365)]).toEqual(['day', 'week', 'month']);
  });

  it('KPIs: entradas/saídas no período e no anterior, saldo, atrasos e paradas', () => {
    const o = buildOverview(base);
    expect(o.kpis).toMatchObject({
      open: 3, created: 3, completed: 1, net: 2,
      createdPrev: 0, completedPrev: 1,
      overdue: 1, dueSoon: 1, stale: 1, leadTime: 2, leadTimePrev: 8,
    });
    expect(o.overdue[0]).toMatchObject({ late: 4 });
    expect(o.stale[0].task.id).toBe('b');
  });

  it('fluxo diário cobre o período', () => {
    const o = buildOverview(base);
    expect(o.flow.bucket).toBe('day');
    expect(o.flow.labels.length).toBe(9);
    expect(o.flow.in.reduce((a, b) => a + b)).toBe(3);
    expect(o.flow.out[2]).toBe(1);
  });

  it('status × etapa com atrasadas por etapa', () => {
    const o = buildOverview(base);
    expect(o.byGroup.map((g) => g.count)).toEqual([1, 2, 2]);
    expect(o.byGroup[2].done).toBe(true);
    expect(o.byGroup[0].stages[0].overdue).toBe(1);
  });

  it('milestones ativos, atrasados e responsáveis', () => {
    const o = buildOverview(base);
    expect(o.milestones).toMatchObject({ active: 1, overdue: 1, concluded: 1, openWithout: 2 });
    expect(o.milestones.rows[0]).toMatchObject({ total: 2, done: 1, pct: 50, lateTasks: 1 });
    expect(o.byUser[0]).toMatchObject({ name: 'Ana', open: 2, overdue: 1 });
    expect(o.byUser[1].name).toBe('Sem responsável');
  });
});
