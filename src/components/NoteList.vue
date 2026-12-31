<template>
  <div class="note-list">
    <label
      v-for="row in rows"
      :key="row.key"
      class="row"
      :class="{ current: row.isCurrent }"
    >
      <span class="name" :class="{ phase: isPhase(row) }">
        <template v-if="isPhase(row)">
          <MoonIcon v-if="isNight(row)" :night="phaseNumber(row.phase)" />
          <font-awesome-icon v-else icon="sun" />
        </template>
        <span>{{ row.title }}</span>
      </span>
      <span class="grow" :data-text="row.text">
        <textarea
          :value="row.text"
          rows="1"
          spellcheck="false"
          :aria-label="row.title"
          @input="$emit('write', row, $event.target.value)"
        ></textarea>
      </span>
    </label>
  </div>
</template>

<script>
import MoonIcon from "./MoonIcon.vue";
import { isNightPhase, phaseNumber } from "../phase.js";

export default {
  components: { MoonIcon },
  props: {
    rows: { type: Array, required: true },
  },
  emits: ["write"],
  computed: {
    current() {
      const row = this.rows.find(({ isCurrent }) => isCurrent);
      return row && row.key;
    },
  },
  watch: {
    current: {
      flush: "post",
      handler() {
        if (!this.$el.contains(document.activeElement)) this.showCurrent();
      },
    },
  },
  mounted() {
    this.showCurrent();
  },
  beforeUpdate() {
    const field = document.activeElement;
    this.held = this.$el.contains(field)
      ? { field, top: field.getBoundingClientRect().top }
      : null;
  },
  updated() {
    if (!this.held) return;
    const { field, top } = this.held;
    if (field === document.activeElement || !field.isConnected) return;
    field.focus({ preventScroll: true });
    this.$el.scrollTop += field.getBoundingClientRect().top - top;
  },
  methods: {
    phaseNumber,
    isPhase({ phase }) {
      return Number.isInteger(phase);
    },
    isNight({ phase }) {
      return isNightPhase(phase);
    },
    showCurrent() {
      const { $el } = this;
      const row = $el.querySelector(".current");
      if (row) {
        $el.scrollTop =
          row.offsetTop - ($el.clientHeight - row.offsetHeight) / 2;
      }
    },
  },
};
</script>

<style scoped lang="scss">
.note-list {
  position: relative;
  display: grid;
  grid-template-columns: fit-content(7em) minmax(0, 1fr);
  align-content: start;
  height: 100%;
  overflow: hidden auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
}

.row {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: 5.6em minmax(0, 1fr);
  grid-template-columns: subgrid;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  line-height: 1.4;
  cursor: text;
  &:focus-within {
    background: rgba(255, 255, 255, 0.05);
  }
}

.name {
  padding: 8px 8px 8px 12px;
  font-size: 0.85em;
  line-height: calc(1.4em / 0.85);
  color: rgba(255, 255, 255, 0.65);
  border-right: 1px solid rgba(255, 255, 255, 0.12);
  overflow-wrap: anywhere;
  .current &,
  :focus-within > & {
    color: white;
  }
  .current & {
    box-shadow: inset 3px 0 0 var(--accent);
  }
  &.phase {
    white-space: nowrap;
    display: flex;
    align-items: flex-start;
    gap: 6px;
  }
  > svg {
    flex: none;
    width: 1.1em;
    height: 1.1em;
    margin-top: 0.27em;
    color: #ffc94d;
    &.moon {
      color: #b9c8ff;
    }
  }
}

.grow {
  display: grid;
  &:after,
  textarea {
    grid-area: 1 / 1;
    min-width: 0;
    padding: 8px 10px;
    font: inherit;
    font-size: max(16px, 0.9em);
    line-height: 1.4;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  &:after {
    content: attr(data-text) " ";
    visibility: hidden;
  }
  textarea {
    width: 100%;
    height: 100%;
    color: inherit;
    background: none;
    border: 0;
    outline: none;
    resize: none;
    overflow: hidden;
  }
}

@media (max-width: 600px) {
  .note-list {
    grid-template-columns: fit-content(5.5em) minmax(0, 1fr);
  }
  .name {
    padding-left: 9px;
  }
}
</style>
