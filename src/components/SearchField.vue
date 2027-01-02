<template>
  <label class="search">
    <font-awesome-icon icon="magnifying-glass" />
    <input
      ref="input"
      type="search"
      autocomplete="off"
      enterkeyhint="done"
      aria-label="Search"
      placeholder="Search"
      :value="modelValue"
      @input="$emit('update:modelValue', $event.target.value)"
      @keyup.enter="$emit('pick')"
    />
  </label>
</template>

<script>
export default {
  props: { modelValue: { type: String, default: "" } },
  emits: ["update:modelValue", "pick"],
  mounted() {
    if (window.matchMedia("(hover: hover)").matches) this.$refs.input.focus();
  },
};
</script>

<style scoped lang="scss">
.search {
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(260px, 70vw);
  margin: 10px auto 6px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--corner);
  background: rgba(255, 255, 255, 0.07);
  &:focus-within {
    border-color: var(--accent);
  }
  svg {
    flex: none;
    width: 14px;
    opacity: 0.6;
  }
  input {
    flex: 1;
    min-width: 0;
    height: 34px;
    padding: 0;
    font: inherit;
    font-size: 16px;
    color: white;
    background: none;
    border: 0;
    outline: none;
    &::-webkit-search-cancel-button {
      display: none;
    }
  }
}
</style>
