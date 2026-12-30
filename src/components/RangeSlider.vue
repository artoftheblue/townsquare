<template>
  <input
    class="slider"
    type="range"
    :min="min"
    :max="max"
    :step="step"
    :value="modelValue"
    :aria-label="label"
    :aria-valuetext="text || undefined"
    :style="{ '--fill': fill }"
    @input="$emit('update:modelValue', Number($event.target.value))"
    @change="$emit('change', Number($event.target.value))"
  />
</template>

<script>
export default {
  props: {
    modelValue: { type: Number, required: true },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    label: { type: String, required: true },
    text: { type: String, default: "" },
  },
  emits: ["update:modelValue", "change"],
  computed: {
    fill() {
      const part = (this.modelValue - this.min) / (this.max - this.min);
      return `${Math.min(1, Math.max(0, part)) * 100}%`;
    },
  },
};
</script>

<style lang="scss">
.slider {
  --track: linear-gradient(
    to right,
    var(--accent) var(--fill),
    rgba(255, 255, 255, 0.22) var(--fill)
  );
  -webkit-appearance: none;
  appearance: none;
  display: block;
  flex: 1;
  min-width: 90px;
  width: 100%;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  outline: none;
  touch-action: pan-y;
  &::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 3px;
    background: var(--track);
  }
  &::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 18px;
    height: 18px;
    margin-top: -6px;
    border: 0;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 5px rgba(0, 0, 0, 0.6);
  }
  &::-moz-range-track {
    height: 6px;
    border-radius: 3px;
    background: var(--track);
  }
  &::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border: 0;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 5px rgba(0, 0, 0, 0.6);
  }
  &:focus-visible::-webkit-slider-thumb {
    box-shadow: 0 0 0 4px rgba(31, 101, 255, 0.55);
  }
  &:focus-visible::-moz-range-thumb {
    box-shadow: 0 0 0 4px rgba(31, 101, 255, 0.55);
  }
  &:disabled {
    opacity: 0.4;
    cursor: default;
  }
  @media (hover: none) {
    height: 42px;
    &::-webkit-slider-thumb {
      width: 24px;
      height: 24px;
      margin-top: -9px;
    }
    &::-moz-range-thumb {
      width: 24px;
      height: 24px;
    }
  }
}
</style>
