// Client REST do basalt. Consome SÓ o contrato definido pelo backend.
// Base /api. Em dev o Vite faz proxy pra http://localhost:4317.

const BASE = '/api'

/**
 * Faz a request e trata erro lendo { error } do corpo quando houver.
 * @param {string} url
 * @param {RequestInit} [options]
 */
async function request(url, options = {}) {
  let res
  try {
    res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    })
  } catch (networkErr) {
    throw new Error('Falha de rede ao acessar a API. Verifique se o servidor está no ar.')
  }

  // DELETE pode vir sem corpo (204) — tenta ler JSON, mas não falha se vazio.
  let payload = null
  const text = await res.text()
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch (e) {
      payload = null
    }
  }

  if (!res.ok) {
    const msg = (payload && payload.error) || `Erro ${res.status} na requisição.`
    throw new Error(msg)
  }

  return payload
}

export function getConfig() {
  return request(`${BASE}/config`)
}

export function listTasks() {
  return request(`${BASE}/tasks`)
}

export function getTask(id) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}`)
}

export function createTask(payload) {
  return request(`${BASE}/tasks`, {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateTask(id, payload) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function moveTask(id, status) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/move`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  })
}

export function deleteTask(id) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  })
}

// --- Vault (pasta config/ + tasks/ + git próprio) ---
// { path, exists, hasConfig, hasTasks, hasGit, needsSetup }
export function getVault() {
  return request(`${BASE}/vault`)
}

// Define/cria o vault no caminho informado. Semeia config/tasks e git init se faltar.
// path: string não-vazia. Retorna o status do vault + { schema, board, gute? } ou erro 400.
export function setVault(path) {
  return request(`${BASE}/vault`, {
    method: 'POST',
    body: JSON.stringify({ path })
  })
}

// --- Vaults configurados (abas) ---
// { active, vaults:[{path,name,exists,hasConfig,hasTasks,hasGit,needsSetup,isDefault}] }
export function listVaults() {
  return request(`${BASE}/vaults`)
}

// Troca o vault ativo (deve já estar na lista). Retorna status + config nova.
export function switchVault(path) {
  return request(`${BASE}/vaults/switch`, { method: 'POST', body: JSON.stringify({ path }) })
}

// Remove um vault da lista (não apaga a pasta). Retorna a lista atualizada.
export function removeVault(path) {
  return request(`${BASE}/vaults`, { method: 'DELETE', body: JSON.stringify({ path }) })
}

// --- Navegador de pastas (picker do SetupWizard) ---
// Lista só subpastas do diretório. Sem path → home. Retorna
// { path, parent, dirs:[{name,path}], roots:[string], sep, home }.
export function listDir(path) {
  const qs = path ? `?path=${encodeURIComponent(path)}` : ''
  return request(`${BASE}/fs/list${qs}`)
}

// --- Saúde do git / setup ---
// { ok, hasRepo, branch, user, hasRemote, remoteUrl, checks:[{id,label,ok,detail,fix}] }
export function getHealthGit() {
  return request(`${BASE}/health/git`)
}

// { ahead, hasUpstream, stashCount }
export function getSyncRecovery() {
  return request(`${BASE}/sync/recovery`)
}
export function syncPushNow() {
  return request(`${BASE}/sync/push`, { method: 'POST', body: '{}' })
}
export function syncRecover() {
  return request(`${BASE}/sync/recover`, { method: 'POST', body: '{}' })
}

// Pull sob demanda. strategy opcional: 'safe' (ff-only, default do servidor) |
// 'rebase'. ok -> { ok:true, message?, newNotifications, notifications };
// falha -> { ok:false, reason: 'diverged'|'no-remote'|'auth'|'timeout'|'other', detail, error }
export function syncPull(strategy) {
  return request(`${BASE}/sync/pull`, {
    method: 'POST',
    body: JSON.stringify(strategy ? { strategy } : {})
  })
}

// --- Usuários (roster) + identidade ---
// roster do time: [{ id, nome, gitEmails, gitNames }]
export function getUsers() {
  return request(`${BASE}/users`)
}
// quem sou eu: { userId, gitName, gitEmail, entry }
export function getMe() {
  return request(`${BASE}/me`)
}
// identifica/cadastra o usuário local (gera/vincula userId no git config) -> { userId, entry, users }
export function registerUser(nome) {
  return request(`${BASE}/users/register`, { method: 'POST', body: JSON.stringify({ nome }) })
}
// edita o nome visível de uma entrada do roster -> { entry, users }
export function updateUser(id, nome) {
  return request(`${BASE}/users/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ nome }) })
}

// --- Notificações (locais por vault) ---
export function getNotifications() {
  return request(`${BASE}/notifications`)
}
// limpa uma (id) ou todas (sem id) -> lista restante
export function clearNotifications(id) {
  return request(`${BASE}/notifications/clear`, { method: 'POST', body: JSON.stringify(id ? { id } : {}) })
}

// --- Histórico / diff de uma tarefa ---
// [{ hash, shortHash, date, author, message }]
export function getHistory(id) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/history`)
}

// { commit:{...}, before, after, diff }
export function getDiff(id, hash) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/diff?hash=${encodeURIComponent(hash)}`)
}

// --- Histórico git global (todos os commits, todo arquivo) — paginado ---
// { commits:[{hash,shortHash,date,authorName,authorEmail,message,filesCount}], hasMore, skip, limit }
export function getGlobalHistory(skip = 0, limit = 50) {
  return request(`${BASE}/history?skip=${skip}&limit=${limit}`)
}

// --- Comentários de uma tarefa ---
export function getComments(id) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/comments`)
}
export function addComment(id, text) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/comments`, {
    method: 'POST',
    body: JSON.stringify({ text })
  })
}
export function removeComment(id, idx) {
  return request(`${BASE}/tasks/${encodeURIComponent(id)}/comments/${idx}`, { method: 'DELETE' })
}

// --- Filtros do board ---
// filters: [string] (nomes de propriedades do schema)
export function saveFilters(filters) {
  return request(`${BASE}/board/filters`, {
    method: 'PUT',
    body: JSON.stringify({ filters })
  })
}

// Config do cartão — o que aparece na face (fields) + subtitle/badge.
export function saveCard(card) {
  return request(`${BASE}/board/card`, { method: 'PUT', body: JSON.stringify(card) })
}

// Config de status (grupos/etapas) — leitura e escrita (migra tarefas em rename).
export function getBoard() {
  return request(`${BASE}/board`)
}

export function saveStatus(payload) {
  return request(`${BASE}/board/status`, { method: 'PUT', body: JSON.stringify(payload) })
}

// Editor de propriedades — add/remove/rename (migra todos os cartões).
// Aceita { properties, renames, optionRenames? }. Só envia optionRenames quando houver.
export function saveProperties(payload) {
  const body = { properties: payload.properties, renames: payload.renames || [] };
  if (Array.isArray(payload.optionRenames) && payload.optionRenames.length) {
    body.optionRenames = payload.optionRenames;
  }
  return request(`${BASE}/schema/properties`, { method: 'PUT', body: JSON.stringify(body) })
}

// --- Assets (imagens coladas/arrastadas no editor) ---
// { data: base64|dataURI, mime } → backend grava em <vault>/assets/, versiona e
// devolve { url, name }. url é servível (/api/assets/<name>).
export function uploadAsset({ data, mime }) {
  return request(`${BASE}/assets`, {
    method: 'POST',
    body: JSON.stringify({ data, mime })
  })
}

// --- Plugins / Extensões (instalação por-vault de repos GitHub) ---
// lista: [{ name, title, version, description, readme, hasIcon, env:[{key,label,secret,required,placeholder}], commands:[{id,label}], configured }]
export function listPlugins() {
  return request(`${BASE}/plugins`)
}
// instala de "owner/repo" ou URL do GitHub (ref opcional) -> { plugins, name, depsWarning?, warning? }
export function installPlugin(repo, ref) {
  return request(`${BASE}/plugins/install`, { method: 'POST', body: JSON.stringify(ref ? { repo, ref } : { repo }) })
}
export function removePlugin(name) {
  return request(`${BASE}/plugins/${encodeURIComponent(name)}`, { method: 'DELETE' })
}
// valores atuais do .env do plugin -> { values }
export function getPluginEnv(name) {
  return request(`${BASE}/plugins/${encodeURIComponent(name)}/env`)
}
export function savePluginEnv(name, values) {
  return request(`${BASE}/plugins/${encodeURIComponent(name)}/env`, { method: 'PUT', body: JSON.stringify({ values }) })
}
// inicia um comando do plugin -> { runId }. O log vem por SSE em pluginRunUrl().
export function runPlugin(name, commandId) {
  return request(`${BASE}/plugins/${encodeURIComponent(name)}/run`, { method: 'POST', body: JSON.stringify(commandId ? { commandId } : {}) })
}
// URL do stream SSE de um run (consumir com EventSource)
export function pluginRunUrl(name, runId) {
  return `${BASE}/plugins/${encodeURIComponent(name)}/run/${encodeURIComponent(runId)}`
}
export function pluginIconUrl(name) {
  return `${BASE}/plugins/${encodeURIComponent(name)}/icon`
}

// --- Changelog (aba Atualizações) --- { markdown, version }
export function getChangelog() {
  return request(`${BASE}/changelog`)
}

export default {
  getConfig,
  getBoard,
  saveStatus,
  saveProperties,
  saveFilters,
  saveCard,
  listTasks,
  getTask,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  getVault,
  setVault,
  listVaults,
  switchVault,
  removeVault,
  listDir,
  getHealthGit,
  syncPull,
  getUsers,
  getMe,
  registerUser,
  updateUser,
  getNotifications,
  clearNotifications,
  getHistory,
  getDiff,
  getGlobalHistory,
  getComments,
  addComment,
  removeComment,
  uploadAsset,
  listPlugins,
  installPlugin,
  removePlugin,
  getPluginEnv,
  savePluginEnv,
  runPlugin,
  pluginRunUrl,
  pluginIconUrl,
  getChangelog
}

// --- Milestones (metas com prazo; arquivos milestones/<id>.md no vault) ---
export function listMilestones() {
  return request(`${BASE}/milestones`)
}
export function createMilestone(payload) {
  return request(`${BASE}/milestones`, { method: 'POST', body: JSON.stringify(payload) })
}
export function updateMilestone(id, payload) {
  return request(`${BASE}/milestones/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(payload) })
}
export function deleteMilestone(id) {
  return request(`${BASE}/milestones/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
