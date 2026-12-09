// milestones-repo.js: CRUD de milestones como arquivos `milestones/<id>.md`
// (frontmatter = metadados, corpo = descrição em markdown). Tarefas apontam pro
// milestone pela propriedade do schema de type 'milestone' (valor = id).

const fs = require('fs');
const path = require('path');
const matter = require('gray-matter');

const config = require('./config');
const { slugify } = require('./validate');

const ID_RE = /^[A-Za-z0-9._-]+$/;
const STATUSES = ['planejado', 'em_andamento', 'concluido', 'cancelado'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const FIELDS = ['titulo', 'status', 'inicio', 'prazo', 'cor', 'responsavel'];

function dir() { return config.MILESTONES_DIR; }

function resolvePath(id) {
  if (typeof id !== 'string' || !ID_RE.test(id) || id.includes('..')) throw new Error(`id inválido: ${id}`);
  const base = path.resolve(dir());
  const full = path.resolve(base, `${id}.md`);
  if (!full.startsWith(base + path.sep)) throw new Error(`id fora do diretório de milestones: ${id}`);
  return full;
}

function normEol(s) { return String(s).replace(/\r\n?/g, '\n'); }

// YAML sem aspas transforma 2026-12-31 em Date (edição à mão); devolve string.
function readData(data) {
  const out = { ...data };
  for (const k of ['inicio', 'prazo', 'created_at', 'updated_at']) {
    if (out[k] instanceof Date) out[k] = k.endsWith('_at') ? out[k].toISOString() : out[k].toISOString().slice(0, 10);
  }
  return out;
}

// Valida e normaliza só os campos presentes no input; '' / null limpa o opcional.
function sanitize(input, { partial }) {
  const out = {};
  for (const k of FIELDS) {
    if (!(k in input)) continue;
    const raw = input[k];
    const v = raw == null ? '' : String(raw).trim();
    if (k === 'titulo') {
      if (!v) throw new Error('validação: milestone precisa de título');
      out.titulo = v;
    } else if (k === 'status') {
      if (v && !STATUSES.includes(v)) throw new Error(`validação: status de milestone inválido "${v}"`);
      out.status = v || 'planejado';
    } else if (k === 'inicio' || k === 'prazo') {
      if (v && !DATE_RE.test(v.slice(0, 10))) throw new Error(`validação: ${k} deve ser data AAAA-MM-DD`);
      out[k] = v ? v.slice(0, 10) : null;
    } else if (k === 'cor') {
      if (v && !COLOR_RE.test(v)) throw new Error('validação: cor inválida');
      out.cor = v || null;
    } else {
      out[k] = v || null;
    }
  }
  if (!partial) {
    if (!out.titulo) throw new Error('validação: milestone precisa de título');
    if (!out.status) out.status = 'planejado';
  }
  const ini = out.inicio !== undefined ? out.inicio : input._prevInicio;
  const fim = out.prazo !== undefined ? out.prazo : input._prevPrazo;
  if (ini && fim && ini > fim) throw new Error('validação: início depois do prazo');
  return out;
}

function write(id, data, body) {
  fs.mkdirSync(dir(), { recursive: true });
  const full = resolvePath(id);
  const tmp = path.join(dir(), `.${id}.tmp`);
  const ordered = { id };
  for (const k of [...FIELDS, 'created_at', 'created_by', 'updated_at', 'updated_by']) {
    if (data[k] !== undefined && data[k] !== null && data[k] !== '') ordered[k] = data[k];
  }
  fs.writeFileSync(tmp, matter.stringify(body == null ? '' : normEol(body), ordered, { sortKeys: false }), 'utf8');
  fs.renameSync(tmp, full);
  return full;
}

function list() {
  let entries;
  try { entries = fs.readdirSync(dir()); } catch { return []; }
  const out = [];
  for (const f of entries) {
    if (!f.endsWith('.md') || f.startsWith('.')) continue;
    const id = f.slice(0, -3);
    if (!ID_RE.test(id)) continue;
    try {
      const parsed = matter.read(path.join(dir(), f));
      out.push({ ...readData(parsed.data), id, descricao: normEol(parsed.content).trim() });
    } catch { /* arquivo corrompido não derruba a lista */ }
  }
  return out;
}

function get(id) {
  const full = resolvePath(id);
  if (!fs.existsSync(full)) throw new Error(`milestone não encontrada: ${id}`);
  const parsed = matter.read(full);
  return { ...readData(parsed.data), id, descricao: normEol(parsed.content).trim() };
}

function nextId(titulo) {
  const base = `M-${slugify(titulo, 50) || 'milestone'}`;
  let id = base;
  for (let n = 2; fs.existsSync(resolvePath(id)); n++) id = `${base}-${n}`;
  return id;
}

function create(input, actor) {
  const data = sanitize(input || {}, { partial: false });
  const id = nextId(data.titulo);
  const now = new Date().toISOString();
  Object.assign(data, { created_at: now, created_by: actor || '', updated_at: now, updated_by: actor || '' });
  return { id, file: write(id, data, input && input.descricao) };
}

function update(id, input, actor) {
  const full = resolvePath(id);
  if (!fs.existsSync(full)) throw new Error(`milestone não encontrada: ${id}`);
  const existing = matter.read(full);
  const ex = readData(existing.data || {});
  const patch = sanitize({ ...(input || {}), _prevInicio: ex.inicio, _prevPrazo: ex.prazo }, { partial: true });
  const data = { ...ex, ...patch, updated_at: new Date().toISOString(), updated_by: actor || '' };
  const body = input && input.descricao !== undefined ? input.descricao : existing.content;
  return { id, file: write(id, data, body) };
}

function remove(id) {
  const full = resolvePath(id);
  if (!fs.existsSync(full)) throw new Error(`milestone não encontrada: ${id}`);
  fs.unlinkSync(full);
  return { id, file: full };
}

module.exports = { list, get, create, update, remove, resolvePath, STATUSES };
