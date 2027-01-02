<template>
  <div class="seat-face" :class="{ dead: player.isDead }">
    <div class="face">
      <Token :role="role" :alignment="side" />
    </div>
    <span>{{ name }}</span>
  </div>
</template>

<script>
import { changedSide } from "../alignment.js";
import Token from "./Token.vue";

export default {
  components: { Token },
  props: {
    player: { type: Object, required: true },
    name: { type: String, required: true },
  },
  computed: {
    role() {
      const { id, image, imageAlt, name } = this.player.role;
      return { id, image, imageAlt, name };
    },
    side() {
      return changedSide(this.player);
    },
  },
};
</script>

<style lang="scss">
.seat-face {
  width: calc(var(--face) + 8px);
  text-align: center;
  .face {
    position: relative;
    width: var(--face);
    height: var(--face);
    margin: 0 auto 2px;
  }
  .token {
    border-width: 2px;
    cursor: inherit;
  }
  &.dead .face:after {
    content: "";
    position: absolute;
    inset: -4% 30% 52%;
    background: url("../assets/shroud.webp") center top / 100% auto no-repeat;
    filter: drop-shadow(0 0 3px rgba(0, 0, 0, 0.9));
  }
  > span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 0.72em;
    line-height: 1.25;
  }
}
</style>
