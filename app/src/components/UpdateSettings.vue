<template>
  <div class="thin-scroll h-full space-y-4 overflow-y-auto pr-1">
    <!-- versão instalada -->
    <section class="set-card relative overflow-hidden">
      <div class="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-accent/10 blur-3xl"></div>
      <div class="relative flex items-center gap-4 px-5 py-4">
        <div class="grid h-11 w-11 flex-shrink-0 place-items-center rounded-xl border border-accent/30 bg-accent/10 text-accent">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-5 w-5"><path d="M10 2.5l6.5 3.75v7.5L10 17.5l-6.5-3.75v-7.5L10 2.5Z" stroke-linejoin="round" /><path d="M10 10l6.5-3.75M10 10v7.5M10 10L3.5 6.25" stroke-linejoin="round" /></svg>
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">Versão instalada</div>
          <div class="flex items-baseline gap-2">
            <span class="font-mono text-[22px] font-semibold leading-tight text-txt">v{{ version || '?' }}</span>
            <span v-if="isElectron" class="flex items-center gap-1.5 text-[12px] text-muted">
              <span class="h-2 w-2 rounded-full" :style="{ background: statusColor }"></span>{{ statusLabel }}
            </span>
          </div>
        </div>
        <button v-if="isElectron && state === 'downloaded'" class="btn-primary" @click="install">Reiniciar para aplicar</button>
        <button
          v-else-if="isElectron"
          class="btn-secondary"
          :disabled="state === 'checking' || state === 'downloading'"
          @click="checkNow"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-4 w-4" :class="{ 'animate-spin': state === 'checking' }"><path d="M16 10a6 6 0 1 1-1.8-4.3" stroke-linecap="round" /><path d="M15 3v3h-3" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Verificar agora
        </button>
      </div>
      <div v-if="!isElectron" class="relative border-t border-ink-500/60 px-5 py-2.5 text-[12px] text-faint">
        Atualização automática só no app desktop. No navegador, baixe a versão nova pelas releases do GitHub.
      </div>
      <div v-else class="set-row relative">
        <div class="min-w-0 flex-1">
          <div class="set-row-label">Verificação automática</div>
          <div class="set-row-hint">{{ intervalMs === '0' ? 'Desligada: só procura quando você clicar em Verificar agora.' : 'Procura versão nova no GitHub nesse intervalo e avisa quando estiver pronta.' }}</div>
        </div>
        <Dropdown :value="intervalMs" :options="intervalOptions" class="w-56" @input="setInterval_" />
      </div>
    </section>

    <!-- novidades: linha do tempo -->
    <section class="set-card">
      <div class="set-card-title !py-2">
        <span>Novidades</span>
        <span class="font-normal normal-case tracking-normal text-faint/70">{{ versions.length ? versions.length + ' versões' : '' }}</span>
        <div class="flex-1"></div>
        <button class="icon-btn h-7 w-7" title="Recarregar" :disabled="loadingLog" @click="loadChangelog">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-4 w-4" :class="{ 'animate-spin': loadingLog }"><path d="M16 10a6 6 0 1 1-1.8-4.3" stroke-linecap="round" /><path d="M15 3v3h-3" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
      </div>

      <div v-if="loadingLog && !versions.length" class="py-8 text-center text-[12.5px] text-faint">Carregando…</div>
      <div v-else-if="!versions.length" class="py-8 text-center text-[12.5px] text-faint">{{ logError || 'Sem changelog.' }}</div>

      <ol v-else class="relative px-5 py-4">
        <li v-for="(v, vi) in versions" :key="v.tag" class="relative pb-6 pl-8 last:pb-1">
          <!-- trilho + marcador -->
          <span v-if="vi < versions.length - 1" class="absolute bottom-0 left-[7px] top-4 w-px" :class="v.unreleased ? 'border-l border-dashed border-ink-line bg-transparent' : 'bg-ink-500'"></span>
          <span
            class="absolute left-0 top-1 grid h-[15px] w-[15px] place-items-center rounded-full border-2"
            :class="markerClass(v)"
          ><span v-if="isCurrent(v)" class="h-1.5 w-1.5 rounded-full bg-ink-900"></span></span>

          <button type="button" class="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-left" @click="toggle(v)">
            <span class="text-[14px] font-semibold" :class="v.unreleased ? 'text-muted' : 'text-txt'">{{ v.unreleased ? 'Em breve' : v.tag }}</span>
            <span v-if="v.date" class="text-[11.5px] text-faint">{{ fmtDate(v.date) }}</span>
            <span v-if="isCurrent(v)" class="pill border border-accent/40 bg-accent/10 text-[10.5px] text-accent">instalada</span>
            <span v-if="v.unreleased" class="pill border border-ink-line text-[10.5px] text-faint">não lançado</span>
            <span class="flex-1"></span>
            <span v-for="c in v.cats" :key="c.name" class="pill text-[10.5px]" :class="catMeta(c.name).pill">{{ c.items.length }} {{ catMeta(c.name).short }}</span>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" class="h-3.5 w-3.5 text-faint transition-transform" :class="{ 'rotate-180': isOpen(v, vi) }"><path d="M6 8l4 4 4-4" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </button>

          <div v-if="isOpen(v, vi)" class="mt-3 space-y-3">
            <p v-for="(t, i) in v.intro" :key="'p' + i" class="text-[12.5px] leading-relaxed text-muted">{{ t }}</p>
            <div v-for="c in v.cats" :key="c.name">
              <div class="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em]" :class="catMeta(c.name).text">
                <span class="h-1.5 w-1.5 rounded-full" :class="catMeta(c.name).dot"></span>{{ c.name }}
              </div>
              <ul class="space-y-1.5 border-l border-ink-500/70 pl-3">
                <li v-for="(it, j) in c.items" :key="j" class="text-[12.5px] leading-relaxed text-muted">
                  <template v-for="(seg, k) in it" :key="k">
                    <b v-if="seg.b" class="font-semibold text-txt">{{ seg.t }}</b>
                    <code v-else-if="seg.c" class="rounded bg-ink-700 px-1 py-px font-mono text-[11.5px] text-txt/90">{{ seg.t }}</code>
                    <template v-else>{{ seg.t }}</template>
                  </template>
                </li>
              </ul>
            </div>
          </div>
        </li>
      </ol>
    </section>
  </div>
</template>

<script>
// '**negrito**' e '`código`' viram segmentos renderizados sem v-html
function segments(text) {
  const out = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ t: text.slice(last, m.index) });
    out.push(m[1] != null ? { t: m[1], b: true } : { t: m[2], c: true });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ t: text.slice(last) });
  return out;
}

// Aba "Atualizações": status/checagem manual do auto-update (Electron), intervalo
// de auto-verificação (parametrizável, com desligar) e o changelog das versões
// (GET /changelog — CHANGELOG.md empacotado). Ações de update via window.electron.update.
import Dropdown from './Dropdown.vue';
import { getChangelog } from '../api';

const intervalKey = 'basalt.updateIntervalMs';
const INTERVALS = ['0', '1800000', '3600000', '10800000', '21600000', '86400000'];

const STATE_LABELS = {
  idle: 'Pronto para verificar.',
  checking: 'Verificando atualizações…',
  uptodate: 'Você está na versão mais recente.',
  available: 'Baixando atualização…',
  downloading: 'Baixando atualização…',
  downloaded: 'Atualização pronta para instalar.',
  error: 'Falha ao verificar atualização.',
};

export default {
  name: 'UpdateSettings',
  components: { Dropdown },
  props: {
    version: { type: String, default: '' },
  },
  data() {
    return {
      isElectron: !!(window.electron && window.electron.update && window.electron.update.isElectron),
      state: 'idle',
      percent: 0,
      intervalMs: this.loadInterval(),
      intervalOptions: [
        { value: '0', label: 'Desligado' },
        { value: '1800000', label: '30 minutos' },
        { value: '3600000', label: '1 hora' },
        { value: '10800000', label: '3 horas' },
        { value: '21600000', label: '6 horas' },
        { value: '86400000', label: '24 horas' },
      ],
      versions: [],
      opened: {}, // tag → aberto/fechado (default: 2 mais recentes + a instalada)
      loadingLog: false,
      logError: '',
    };
  },
  computed: {
    statusLabel() {
      if (this.state === 'downloading' && this.percent) return `Baixando atualização… ${this.percent}%`;
      return STATE_LABELS[this.state] || '';
    },
    statusColor() {
      if (this.state === 'downloaded' || this.state === 'available' || this.state === 'downloading') return '#e8873a';
      if (this.state === 'uptodate') return '#4caf72';
      if (this.state === 'error') return '#e0566b';
      return '#6f6f6f';
    },
  },
  created() {
    if (this.isElectron) {
      this._off = window.electron.update.onStatus((s) => {
        if (!s || !s.state) return;
        this.state = s.state;
        if (typeof s.percent === 'number') this.percent = s.percent;
      });
    }
    this.loadChangelog();
  },
  beforeUnmount() { if (this._off) this._off(); },
  methods: {
    loadInterval() {
      try {
        const v = localStorage.getItem(intervalKey);
        return INTERVALS.includes(v) ? v : '10800000';
      } catch (e) { return '10800000'; }
    },
    setInterval_(v) {
      if (!INTERVALS.includes(v)) return;
      this.intervalMs = v;
      try { localStorage.setItem(intervalKey, v); } catch (e) { /* ignore */ }
      // aplica no main + avisa o App (que também re-agenda e checa)
      try { if (window.electron && window.electron.update) window.electron.update.setInterval(Number(v)); } catch (e) { /* noop */ }
      try { window.dispatchEvent(new CustomEvent('update-prefs-changed')); } catch (e) { /* ignore */ }
    },
    checkNow() {
      try { if (window.electron && window.electron.update) window.electron.update.check(); } catch (e) { /* noop */ }
    },
    install() {
      try { if (window.electron && window.electron.update) window.electron.update.install(); } catch (e) { /* noop */ }
    },
    async loadChangelog() {
      this.loadingLog = true;
      this.logError = '';
      try {
        const r = await getChangelog();
        this.versions = this.parseChangelog((r && r.markdown) || '');
      } catch (e) {
        this.logError = e.message || 'Falha ao carregar o changelog.';
      } finally {
        this.loadingLog = false;
      }
    },
    // keep-a-changelog → [{ tag, date, unreleased, intro[], cats[{ name, items[segmentos] }] }]
    parseChangelog(md) {
      const out = [];
      let cur = null;
      let cat = null;
      let item = null;
      const flush = () => { if (item && cat) cat.items.push(segments(item)); item = null; };
      for (const raw of String(md || '').split(/\r?\n/)) {
        const line = raw.replace(/\s+$/, '');
        const mv = /^##\s+\[?([^\]]+?)\]?\s*(?:-\s*(.+))?$/.exec(line);
        if (/^##\s+/.test(line) && mv) {
          flush();
          const ver = (mv[1] || '').trim();
          cur = { tag: /^\d/.test(ver) ? 'v' + ver : ver, date: (mv[2] || '').trim(), unreleased: !/^\d/.test(ver), intro: [], cats: [] };
          cat = null;
          out.push(cur);
          continue;
        }
        if (!cur) continue;
        if (/^###\s+/.test(line)) { flush(); cat = { name: line.replace(/^###\s+/, '').trim(), items: [] }; cur.cats.push(cat); continue; }
        const mi = /^[-*]\s+(.+)/.exec(line);
        if (mi) { flush(); if (!cat) { cat = { name: 'Mudanças', items: [] }; cur.cats.push(cat); } item = mi[1]; continue; }
        if (!line.trim()) { flush(); continue; }
        if (item) item += ' ' + line.trim(); // continuação do item quebrado em linhas
        else cur.intro.push(line.replace(/\*\*/g, ''));
      }
      flush();
      return out.filter((v) => v.cats.some((c) => c.items.length) || v.intro.length).slice(0, 40);
    },
    isCurrent(v) { return v.tag === 'v' + this.version; },
    isOpen(v, i) { return this.opened[v.tag] ?? (i < 2 || this.isCurrent(v)); },
    toggle(v) { this.opened = { ...this.opened, [v.tag]: !this.isOpen(v, this.versions.indexOf(v)) }; },
    markerClass(v) {
      if (this.isCurrent(v)) return 'border-accent bg-accent shadow-[0_0_0_4px_rgba(232,135,58,0.18)]';
      if (v.unreleased) return 'border-dashed border-ink-line bg-ink-850';
      return 'border-ink-line bg-ink-800';
    },
    catMeta(name) {
      const n = String(name).toLowerCase();
      if (n.startsWith('adicion')) return { short: 'novos', pill: 'bg-emerald-500/10 text-emerald-300', text: 'text-emerald-300/90', dot: 'bg-emerald-400' };
      if (n.startsWith('corrig')) return { short: 'correções', pill: 'bg-amber-500/10 text-amber-300', text: 'text-amber-300/90', dot: 'bg-amber-400' };
      if (n.startsWith('remov')) return { short: 'removidos', pill: 'bg-red-500/10 text-red-300', text: 'text-red-300/90', dot: 'bg-red-400' };
      if (n.startsWith('segur')) return { short: 'segurança', pill: 'bg-violet-500/10 text-violet-300', text: 'text-violet-300/90', dot: 'bg-violet-400' };
      if (n.startsWith('obsolet') || n.startsWith('deprec')) return { short: 'obsoletos', pill: 'bg-ink-600 text-faint', text: 'text-faint', dot: 'bg-faint' };
      return { short: 'mudanças', pill: 'bg-sky-500/10 text-sky-300', text: 'text-sky-300/90', dot: 'bg-sky-400' };
    },
    fmtDate(d) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
      return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
    },
  },
};
</script>
