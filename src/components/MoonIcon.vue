<template>
  <svg class="moon" viewBox="0 0 24 24" aria-hidden="true" :data-day="day">
    <circle class="shade" cx="12" cy="12" r="10.5" />
    <path class="lit" transform="rotate(-25 12 12)" :d="shape" />
  </svg>
</template>

<script>
import { moonDay, moonShape } from "../moon.js";

export default {
  props: { night: { type: Number, required: true } },
  computed: {
    day() {
      return moonDay(this.night);
    },
    shape() {
      return moonShape(this.day);
    },
  },
};
</script>

<style lang="scss">
.moon {
  flex: none;
  width: 1.15em;
  height: 1.15em;
  fill: currentColor;
  .shade {
    fill-opacity: 0.2;
    stroke: currentColor;
    stroke-opacity: 0.45;
    stroke-width: 1;
  }
}
</style>
