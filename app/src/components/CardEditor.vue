<template>
  <div class="flex h-full flex-col">
    <div class="thin-scroll min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
      <section class="set-card overflow-hidden">
        <div class="set-card-title">Aparência</div>
        <div class="set-row">
          <div class="min-w-0 flex-1">
            <div class="set-row-label">Subtítulo</div>
            <div class="set-row-hint">Texto pequeno no rodapé do cartão.</div>
          </div>
          <Dropdown :value="subtitle" :options="propOptions" placeholder="Nenhum" clearable class="w-56" @input="(v) => (subtitle = v || '')" />
        </div>
        <div class="set-row">
          <div class="min-w-0 flex-1">
            <div class="set-row-label">Destaque</div>
            <div class="set-row-hint">Badge no canto do cartão.</div>
          </div>
          <Dropdown :value="badge" :options="badgeOptions" placeholder="Nenhum" clearable class="w-56" @input="(v) => (badge = v || '')" />
        </div>
      </section>

      <section class="set-card overflow-hidden">
        <div class="set-card-title">
          Etiquetas no cartão
          <span class="ml-auto font-normal normal-case tracking-normal text-faint">{{ fields.length }} visíveis</span>
        </div>
        <div v-for="p in toggleProps" :key="p.key" class="set-row !min-h-[44px] transition-colors hover:bg-ink-800/60">
          <div class="flex min-w-0 flex-1 items-baseline gap-2">
            <span class="truncate text-[13px]" :class="fields.includes(p.key) ? 'text-txt' : 'text-muted'">{{ p.label }}</span>
            <span class="truncate font-mono text-[11px] text-faint/70">{{ p.key }}</span>
          </div>
          <Toggle :model-value="fields.includes(p.key)" @update:model-value="toggleField(p.key)" />
        </div>
        <p v-if="!toggleProps.length" class="px-4 py-3 text-[12.5px] text-faint">Sem propriedades.</p>
      </section>
    </div>

    <div class="mt-3 flex flex-shrink-0 items-center gap-3 border-t border-ink-500 pt-3">
      <span v-if="error" class="flex-1 truncate text-[12px] text-red-300" :title="error">{{ error }}</span>
      <div v-else class="flex-1"></div>
      <button class="btn-primary" :disabled="saving" @click="save">{{ saving ? 'Salvando…' : 'Salvar cartão' }}</button>
    </div>
  </div>
</template>

<script>
import Dropdown from './Dropdown.vue';
import Toggle from './Toggle.vue';
import { saveCard } from '../api';

export default {
  name: 'CardEditor',
  components: { Dropdown, Toggle },
  props: { config: { type: Object, required: true } },
  data() {
    const card = (this.config.board && this.config.board.card) || {};
    // Descarta refs órfãs (propriedades removidas) já na carga — o editor não
    // pode arrastar pra frente uma chave que não existe mais e travar o save.
    const props = (this.config.schema && this.config.schema.properties) || {};
    const derived = (this.config.schema && this.config.schema.derived) || [];
    const known = (k) => !!k && (Object.prototype.hasOwnProperty.call(props, k) || derived.includes(k));
    return {
      fields: Array.isArray(card.fields) ? card.fields.filter((k) => typeof k === 'string' && known(k)) : [],
      subtitle: known(card.subtitle) ? card.subtitle : '',
      badge: known(card.badge) ? card.badge : '',
      saving: false,
      error: '',
    };
  },
  computed: {
    schemaProps() { return (this.config.schema && this.config.schema.properties) || {}; },
    derived() { return (this.config.schema && this.config.schema.derived) || []; },
    titleKey() { return (this.config.board && this.config.board.card && this.config.board.card.title) || 'titulo'; },
    toggleProps() {
      return Object.keys(this.schemaProps)
        .filter((k) => k !== this.titleKey)
        .map((k) => ({ key: k, label: this.schemaProps[k].label || k }));
    },
    propOptions() {
      return this.toggleProps.map((p) => ({ value: p.key, label: p.label }));
    },
    badgeOptions() {
      const opts = this.propOptions.slice();
      this.derived.forEach((k) => opts.push({ value: k, label: k }));
      return opts;
    },
  },
  methods: {
    toggleField(key) {
      const i = this.fields.indexOf(key);
      if (i >= 0) this.fields.splice(i, 1);
      else this.fields.push(key);
    },
    async save() {
      this.error = '';
      this.saving = true;
      try {
        const updated = await saveCard({ fields: this.fields, subtitle: this.subtitle, badge: this.badge });
        this.$emit('saved', updated);
      } catch (e) {
        this.error = e.message || 'Falha ao salvar.';
      } finally {
        this.saving = false;
      }
    },
  },
};
</script>
