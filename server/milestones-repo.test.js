// milestones-repo.test.js: CRUD, validação de campos e id único por título.
// Isolamento igual ao tasks-repo.test.js: homedir fake antes do require.

import { describe, it, expect, afterAll } from 'vitest';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const fs = require('fs');
const os = require('os');
const path = require('path');

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'basalt-ms-test-'));
const realHomedir = os.homedir;
os.homedir = () => tmpHome;
delete process.env.BASALT_VAULT;
delete require.cache[require.resolve('./config.js')];
delete require.cache[require.resolve('./milestones-repo.js')];
require('./config.js');
const repo = require('./milestones-repo.js');

afterAll(() => {
  os.homedir = realHomedir;
  fs.rmSync(tmpHome, { recursive: true, force: true });
});

describe('milestones-repo', () => {
  it('cria com id M-<slug>, status default e descrição no corpo', () => {
    const { id } = repo.create({ titulo: 'Módulo Fiscal', prazo: '2027-03-31', descricao: 'NF-e e CT-e' }, 'Ana');
    expect(id).toBe('M-modulo-fiscal');
    const m = repo.get(id);
    expect(m).toMatchObject({ titulo: 'Módulo Fiscal', status: 'planejado', prazo: '2027-03-31', descricao: 'NF-e e CT-e', created_by: 'Ana' });
  });

  it('título repetido ganha sufixo em vez de sobrescrever', () => {
    expect(repo.create({ titulo: 'Módulo Fiscal' }).id).toBe('M-modulo-fiscal-2');
  });

  it('update parcial preserva o resto e limpa com null', () => {
    repo.update('M-modulo-fiscal', { status: 'em_andamento', prazo: null }, 'Bia');
    const m = repo.get('M-modulo-fiscal');
    expect(m.status).toBe('em_andamento');
    expect(m.prazo).toBeUndefined();
    expect(m.descricao).toBe('NF-e e CT-e');
    expect(m.updated_by).toBe('Bia');
  });

  it('rejeita status, data e intervalo inválidos', () => {
    expect(() => repo.create({ titulo: 'X', status: 'feito' })).toThrow(/status/);
    expect(() => repo.create({ titulo: 'X', prazo: '31/03/2027' })).toThrow(/data/);
    expect(() => repo.create({ titulo: 'X', inicio: '2027-05-01', prazo: '2027-04-01' })).toThrow(/início/);
    expect(() => repo.update('M-modulo-fiscal', { inicio: '2099-01-01', prazo: '2027-01-01' })).toThrow(/início/);
    expect(() => repo.create({ titulo: '  ' })).toThrow(/título/);
  });

  it('lista e remove; id com path traversal é recusado', () => {
    expect(repo.list().map((m) => m.id).sort()).toEqual(['M-modulo-fiscal', 'M-modulo-fiscal-2']);
    repo.remove('M-modulo-fiscal-2');
    expect(repo.list()).toHaveLength(1);
    expect(() => repo.get('../config/schema')).toThrow(/id inválido/);
  });
});
