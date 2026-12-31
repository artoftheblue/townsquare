<template>
  <div
    ref="cells"
    class="segments strip"
    role="group"
    :aria-label="label"
    @pointerdown="press"
    @pointermove="move"
    @pointerup="release"
    @pointercancel="drag = null"
  >
    <button
      v-for="number in numbers"
      :key="number"
      type="button"
      :class="{ active: isIn(number) }"
      :aria-pressed="isIn(number)"
      @click="pick(number, $event)"
    >
      {{ number }}
    </button>
    <button
      type="button"
      :class="{ active: !modelValue }"
      :aria-pressed="!modelValue"
      @click="$event.detail || $emit('update:modelValue', null)"
    >
      ?
    </button>
  </div>
</template>

<script>
import { clamp } from "../layout.js";

export default {
  props: {
    modelValue: { type: Array, default: null },
    first: { type: Number, default: 0 },
    count: { type: Number, default: 9 },
    label: { type: String, required: true },
  },
  emits: ["update:modelValue"],
  data() {
    return { drag: null };
  },
  computed: {
    numbers() {
      return Array.from({ length: this.count }, (_, i) => this.first + i);
    },
  },
  methods: {
    isIn(number) {
      const { modelValue: range } = this;
      return !!range && number >= range[0] && number <= range[1];
    },
    set(a, b) {
      this.$emit("update:modelValue", [Math.min(a, b), Math.max(a, b)]);
    },
    cellAt({ clientX }) {
      const { left, width } = this.$refs.cells.getBoundingClientRect();
      return Math.floor(((clientX - left) / width) * (this.count + 1));
    },
    numberAt(event) {
      return this.first + clamp(this.cellAt(event), 0, this.count - 1);
    },
    press(event) {
      if (event.button) return;
      if (this.cellAt(event) >= this.count) {
        this.$emit("update:modelValue", null);
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      const at = this.numberAt(event);
      const [low, high] = this.modelValue || [at, at];
      const isEnd = low !== high && (at === low || at === high);
      const anchor = isEnd ? low + high - at : at;
      this.drag = { anchor, at, moved: false };
      if (!isEnd) this.set(at, at);
    },
    move(event) {
      const { drag } = this;
      if (!drag) return;
      const at = this.numberAt(event);
      if (at === drag.at) return;
      Object.assign(drag, { at, moved: true });
      this.set(drag.anchor, at);
    },
    release() {
      const { drag } = this;
      this.drag = null;
      if (drag && !drag.moved && drag.anchor !== drag.at) {
        this.set(drag.at, drag.at);
      }
    },
    pick(number, { detail, shiftKey }) {
      if (detail) return;
      const [low, high] = (shiftKey && this.modelValue) || [number, number];
      this.set(Math.min(low, number), number < low ? high : number);
    },
  },
};
</script>

<style scoped lang="scss">
.strip {
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  button {
    flex: 1 1 0;
    padding: 5px 0;
    font-variant-numeric: tabular-nums;
  }
}
</style>
