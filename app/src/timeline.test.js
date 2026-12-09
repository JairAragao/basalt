import { describe, it, expect } from 'vitest';
import { dayOf, taskSpan, buildRows, computeRange, headerTicks } from './timeline';

const today = dayOf('2026-12-09');
const base = { doneStageIds: ['Pronto'], statusKey: 'status', today };

describe('timeline', () => {
  it('dayOf aceita YYYY-MM-DD e ISO', () => {
    expect(dayOf('2026-12-10') - dayOf('2026-12-09')).toBe(1);
    expect(dayOf(null)).toBeNull();
  });

  it('tarefa aberta vai até hoje; com prazo futuro vai até o prazo; atrasada marca overdue', () => {
    const t = { status: 'Dev', created_at: '2026-12-01T12:00:00Z' };
    expect(taskSpan(t, base)).toMatchObject({ start: dayOf('2026-12-01'), end: today, done: false });
    expect(taskSpan({ ...t, prazo: '2026-12-20' }, { ...base, endProp: 'prazo' }).end).toBe(dayOf('2026-12-20'));
    expect(taskSpan({ ...t, prazo: '2026-12-05' }, { ...base, endProp: 'prazo' })).toMatchObject({ end: today, overdue: true });
  });

  it('tarefa concluída termina na conclusão', () => {
    const t = { status: 'Pronto', created_at: '2026-11-01T12:00:00Z', completed_at: '2026-11-10T12:00:00Z' };
    expect(taskSpan(t, base)).toMatchObject({ end: dayOf('2026-11-10'), done: true, overdue: false });
  });

  it('agrupa por milestone, esconde concluídas e respeita grupo recolhido', () => {
    const milestones = [{ id: 'M-a', titulo: 'A', inicio: '2026-12-01', prazo: '2027-01-15', status: 'em_andamento' }];
    const tasks = [
      { id: '1', status: 'Dev', created_at: '2026-12-02T12:00:00Z', ms: 'M-a' },
      { id: '2', status: 'Pronto', created_at: '2026-12-02T12:00:00Z', completed_at: '2026-12-05T12:00:00Z', ms: 'M-a' },
      { id: '3', status: 'Dev', created_at: '2026-12-03T12:00:00Z' },
    ];
    const rows = buildRows({ ...base, milestones, tasks, propKey: 'ms', showDone: false, collapsed: { _loose: true } });
    expect(rows.map((r) => r.kind)).toEqual(['milestone', 'task', 'loose']);
    expect(rows[0]).toMatchObject({ total: 2, done: 1, pct: 50, start: dayOf('2026-12-01'), end: dayOf('2027-01-15') });
    expect(rows[2].visible).toBe(1);
  });

  it('milestone sem datas usa o intervalo das tarefas', () => {
    const rows = buildRows({ ...base, milestones: [{ id: 'M-b', titulo: 'B' }], tasks: [{ id: '1', status: 'Dev', created_at: '2026-12-01T12:00:00Z', ms: 'M-b' }], propKey: 'ms', showDone: true, collapsed: {} });
    expect(rows[0]).toMatchObject({ start: dayOf('2026-12-01'), end: today, hasDates: false });
  });

  it('range cobre barras e hoje com folga mínima; cabeçalho marca meses', () => {
    const r = computeRange([{ start: dayOf('2026-12-01'), end: dayOf('2026-12-03') }], today);
    expect(r.start).toBe(dayOf('2026-12-01') - 10);
    expect(r.days).toBeGreaterThanOrEqual(61);
    const ticks = headerTicks(r, 'semana');
    expect(ticks.months.map((m) => m.label)).toContain('jan 2027');
    expect(ticks.minor.length).toBe(r.days);
  });
});
