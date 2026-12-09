<template>
  <div
    class="group relative flex-shrink-0 cursor-pointer overflow-hidden rounded-lg border p-2.5 shadow-sm transition-colors"
    :class="tint ? 'hover:brightness-125' : 'border-ink-500 bg-ink-700 hover:border-ink-line hover:bg-ink-600'"
    :style="tint ? { backgroundColor: tint + '30', borderColor: tint + '60' } : {}"
    @click="$emit('open', task)"
  >
    <button
      class="icon-btn absolute right-1.5 top-1.5 z-10 h-6 w-6 bg-ink-800/60 opacity-0 group-hover:opacity-100"
      title="Excluir"
      @click.stop="$emit('delete', task)"
    >
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" class="h-3.5 w-3.5">
        <path d="M4 6h12M8 6V4.5h4V6M6.5 6l.6 9h5.8l.6-9" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <!-- capa (sangra até as bordas do card) -->
    <img
      v-if="coverValue"
      :src="coverValue"
      alt=""
      class="-mx-2.5 -mt-2.5 mb-2 block h-16 w-[calc(100%+1.25rem)] max-w-none object-cover"
    />

    <div class="flex items-start gap-2 pr-5">
      <span v-if="iconValue" class="flex-shrink-0 leading-none">
        <img v-if="isImg(iconValue)" :src="iconValue" alt="" class="h-5 w-5 rounded object-cover" />
        <span v-else class="text-base leading-none">{{ iconValue }}</span>
      </span>
      <div class="line-clamp-3 flex-1 text-[13px] font-medium leading-snug text-txt">
        {{ titleValue || '(sem título)' }}
      </div>
    </div>

    <!-- propriedades: UMA por linha, SÓ o valor (rótulo fica no title/hover).
         select/multiselect viram chips coloridos; demais tipos, texto puro. -->
    <div v-if="hasMeta" class="mt-2 space-y-1">
      <div v-for="chip in extraChips" :key="chip.key" class="text-[12px]">
        <div v-if="chip.options" class="flex flex-wrap gap-1">
          <span
            v-for="opt in chip.options"
            :key="opt"
            class="pill"
            :style="{ backgroundColor: colorOf(opt, chip.meta) + '26', color: colorOf(opt, chip.meta) }"
            :title="chip.label"
          >{{ opt }}</span>
        </div>
        <div v-else class="min-w-0 break-words text-muted" :title="chip.label">{{ chip.value }}</div>
      </div>

      <div v-if="badgeValue !== null && badgeValue !== undefined && badgeValue !== ''">
        <span class="pill" :class="badgeClass" :title="badgeLabel">{{ badgeValue }}</span>
      </div>
    </div>

    <div v-if="subtitleValue" class="mt-2 flex items-center gap-1.5 text-[11px] text-faint">
      <span class="grid h-4 w-4 place-items-center rounded-full bg-ink-500 text-[9px] uppercase text-muted">
        {{ initial }}
      </span>
      {{ subtitleValue }}
    </div>
  </div>
</template>

<script>
import { unref } from 'vue';
import { displayValue, isImageRef } from '../format';
import { colorFor } from '../palette';

export default {
  name: 'TaskCard',
  inject: {
    injectedUsers: { from: 'basaltUsers', default: null },
    injectedMilestones: { from: 'basaltMilestones', default: null },
  },
  props: {
    task: { type: Object, required: true },
    config: { type: Object, required: true },
    tint: { type: String, default: null },
  },
  methods: {
    isImg(v) { return isImageRef(v); },
    colorOf(opt, meta) { return colorFor(opt, meta); },
    // formata valor p/ exibição: multiselect (a;b;c → "a, b, c"), user (id → nome).
    formatVal(prop, v) {
      if (prop && prop.type === 'multiselect') {
        return String(v).split(';').map((s) => s.trim()).filter(Boolean).join(', ');
      }
      if (prop && prop.type === 'user') {
        // user múltiplo: "id1;id2" → "Nome1, Nome2"
        return String(v).split(';').map((s) => s.trim()).filter(Boolean).map((id) => {
          const u = this.usersList.find((x) => x.id === id);
          return u ? (u.nome || u.id) : id;
        }).join(', ');
      }
      if (prop && prop.type === 'milestone') {
        const m = this.milestonesList.find((x) => x.id === v);
        return m ? m.titulo : v;
      }
      return displayValue(prop, v);
    },
  },
  computed: {
    usersList() {
      return unref(this.injectedUsers) || [];
    },
    milestonesList() {
      return unref(this.injectedMilestones) || [];
    },
    cardCfg() { return (this.config.board && this.config.board.card) || {}; },
    properties() { return (this.config.schema && this.config.schema.properties) || {}; },
    coverValue() { return this.task.cover || null; },
    iconValue() { return this.task.icon || null; },
    titleValue() { return this.task[this.cardCfg.title || 'titulo']; },
    subtitleValue() { return this.cardCfg.subtitle ? this.task[this.cardCfg.subtitle] : null; },
    initial() { return (this.subtitleValue || '?').toString().charAt(0); },
    badgeValue() { return this.cardCfg.badge ? this.task[this.cardCfg.badge] : null; },
    // Rótulo do badge vem da propriedade configurada (genérico, não fixo).
    badgeLabel() {
      const k = this.cardCfg.badge;
      return (k && this.properties[k] && this.properties[k].label) || k || '';
    },
    badgeClass() {
      const n = Number(this.badgeValue);
      if (Number.isNaN(n)) return 'bg-ink-600 text-muted';
      if (n >= 20) return 'bg-red-500/15 text-red-300';
      if (n >= 8) return 'bg-amber-500/15 text-amber-300';
      return 'bg-ink-600 text-muted';
    },
    // Campos exibidos na face do cartão = board.card.fields (Configurações).
    // Sem fallback fixo: se nada foi configurado, não inventa chaves.
    fieldKeys() {
      const c = this.cardCfg;
      const fields = Array.isArray(c.fields) ? c.fields : [];
      const used = new Set([c.title, c.subtitle, c.badge]);
      return fields.filter((k) => k && !used.has(k));
    },
    extraChips() {
      const out = [];
      this.fieldKeys.forEach((key) => {
        const v = this.task[key];
        if (v === null || v === undefined || v === '') return;
        const prop = this.properties[key] || {};
        if (prop.hidden) return; // propriedade oculta não aparece no card
        const label = prop.label || key;
        if (prop.type === 'enum' || prop.type === 'multiselect') {
          const options = prop.type === 'multiselect'
            ? String(v).split(';').map((s) => s.trim()).filter(Boolean)
            : [String(v).trim()].filter(Boolean);
          if (options.length) out.push({ key, label, options, meta: prop.optionMeta || {} });
          return;
        }
        out.push({ key, label, value: this.formatVal(prop, v) });
      });
      return out;
    },
    hasMeta() {
      return this.extraChips.length > 0 || (this.badgeValue !== null && this.badgeValue !== undefined && this.badgeValue !== '');
    },
  },
};
</script>
