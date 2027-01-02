<template>
  <Teleport to="#app" defer>
    <Transition name="pop">
      <div
        v-if="ui.countsPanel"
        ref="panel"
        class="counts-panel panel"
        :style="place"
        role="dialog"
        aria-label="Character counts"
        @keydown.esc.stop="close"
      >
        <header>
          <h4>Character counts</h4>
          <button v-show="isChanged" class="btn ghost" @click="reset">
            <font-awesome-icon icon="rotate-left" />
            Reset
          </button>
          <CloseButton @click="close" />
        </header>
        <div v-for="row in rows" :key="row.team" class="row" :class="row.team">
          <span>{{ row.title }}</span>
          <NumberStrip
            :model-value="row.range"
            :first="row.first"
            :label="row.title"
            @update:model-value="change(row.team, $event)"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import CloseButton from "./CloseButton.vue";
import NumberStrip from "./NumberStrip.vue";
import { ui } from "../ui.js";
import { clamp } from "../layout.js";
import { changeCount, countsOf, TEAMS, usualCounts } from "../counts.js";

const TITLES = {
  townsfolk: "Townsfolk",
  outsider: "Outsiders",
  minion: "Minions",
  demon: "Demons",
};
const EDGE = 8;

export default {
  components: { CloseButton, NumberStrip },
  props: {
    anchor: { type: Object, default: null },
  },
  data() {
    return { ui, place: null };
  },
  computed: {
    ...mapState(["session"]),
    ...mapGetters({ size: "players/nonTravellers" }),
    isChanged() {
      return Object.keys(this.session.counts).length > 0;
    },
    rows() {
      const counts = countsOf(this.size, this.session.counts);
      const usual = usualCounts(this.size);
      return TEAMS.map((team) => ({
        team,
        title: TITLES[team],
        range: counts[team],
        first: Math.max(0, usual[team] - 4),
      }));
    },
  },
  watch: {
    "ui.countsPanel"(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      window[action]("resize", this.settle);
      if (open) this.$nextTick(this.settle);
    },
    size(size) {
      if (size < 5) this.close();
    },
    "session.isSpectator": "close",
  },
  beforeUnmount() {
    this.close();
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
    window.removeEventListener("resize", this.settle);
  },
  methods: {
    settle() {
      const { panel } = this.$refs;
      if (!panel || !this.anchor) return;
      const { offsetWidth: width, offsetHeight: height } = panel;
      const { x, y } = this.anchor;
      const fit = (at, size, room) =>
        clamp(at, EDGE, Math.max(EDGE, room - size - EDGE));
      this.place = {
        left: `${fit(x - width / 2, width, window.innerWidth)}px`,
        top: `${fit(y, height, window.innerHeight)}px`,
      };
    },
    change(team, range) {
      this.$store.commit(
        "session/setCounts",
        changeCount(this.size, this.session.counts, team, range),
      );
    },
    reset() {
      this.$store.commit("session/setCounts", {});
    },
    close() {
      ui.countsPanel = false;
    },
    closeOnOutside({ target }) {
      if (!target.closest(".counts-panel, .count")) this.close();
    },
  },
};
</script>

<style scoped lang="scss">
@use "../vars.scss" as *;

.counts-panel {
  position: fixed;
  z-index: 85;
  width: min(400px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px);
  overflow-y: auto;
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 0.9em;
}

header {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  margin-right: -6px;
  h4 {
    margin: 0 auto 0 0;
    font-size: 1em;
  }
  .btn {
    padding: 3px 12px;
    font-size: 0.85em;
  }
}

.row {
  display: grid;
  grid-template-columns: 5em 1fr;
  align-items: center;
  gap: 8px;
  > span {
    color: var(--team);
  }
  --pick: var(--team);
  &.townsfolk {
    --team: #6c9bff;
    --pick: #{$townsfolk};
  }
  &.outsider {
    --team: #{$outsider};
    --pick: #1b8fb3;
  }
  &.minion {
    --team: #{$minion};
    --pick: #c25000;
  }
  &.demon {
    --team: #ff4a50;
    --pick: #{$demon};
  }
}

@media (hover: none) {
  .counts-panel :deep(.segments button) {
    min-height: 40px;
  }
  header {
    height: 42px;
  }
}

@media (max-width: 600px) and (min-height: 500px) {
  .row {
    grid-template-columns: 1fr;
    gap: 3px;
  }
}
</style>
