<template>
  <div v-if="visible" ref="root" class="phase">
    <button
      class="chip phase-chip"
      :class="{ night, open: ui.phasePanel }"
      :title="label || 'Day and night'"
      :aria-label="label || 'Day and night'"
      @click="toggle"
    >
      <font-awesome-icon :icon="night ? 'moon' : 'sun'" />
      <span v-if="label" class="label">{{ label }}</span>
    </button>

    <Transition name="pop">
      <div
        v-if="ui.phasePanel && isStoryteller"
        class="phase-panel panel"
        @keydown.esc.stop="close"
      >
        <div class="now" :class="{ night }">
          <font-awesome-icon :icon="night ? 'moon' : 'sun'" />
          {{ label || "Not started" }}
        </div>
        <div class="row">
          <button class="btn ghost" :disabled="!session.phase" @click="back">
            <font-awesome-icon icon="chevron-left" />
            {{ previousLabel }}
          </button>
          <button class="btn primary" @click="next">
            {{ nextLabel }}
            <font-awesome-icon icon="chevron-right" />
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { ui } from "../ui.js";
import {
  isNightPhase,
  nextPhase,
  phaseLabel,
  previousPhase,
} from "../phase.js";

export default {
  data() {
    return { ui };
  },
  computed: {
    ...mapState(["grimoire", "session"]),
    ...mapState("players", ["players"]),
    isStoryteller() {
      return !this.session.isSpectator;
    },
    visible() {
      return (
        this.session.phase > 0 ||
        (this.isStoryteller && this.players.length > 0)
      );
    },
    night() {
      return this.session.phase > 0
        ? isNightPhase(this.session.phase)
        : this.grimoire.isNight;
    },
    label() {
      return phaseLabel(this.session.phase);
    },
    current() {
      return this.session.phase || (this.grimoire.isNight ? 1 : 0);
    },
    previousLabel() {
      return phaseLabel(this.session.phase - 1) || "Not started";
    },
    nextLabel() {
      return phaseLabel(this.current + 1);
    },
  },
  watch: {
    "ui.phasePanel"(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      if (open) {
        ui.timerPanel = false;
        ui.notesPanel = false;
      }
    },
    "ui.timerPanel"(open) {
      if (open) ui.phasePanel = false;
    },
    "ui.notesPanel"(open) {
      if (open) ui.phasePanel = false;
    },
  },
  beforeUnmount() {
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
  },
  methods: {
    toggle() {
      if (this.isStoryteller) ui.phasePanel = !ui.phasePanel;
    },
    close() {
      ui.phasePanel = false;
    },
    closeOnOutside(event) {
      if (this.$refs.root && !this.$refs.root.contains(event.target)) {
        this.close();
      }
    },
    next() {
      nextPhase(this.$store);
    },
    back() {
      previousPhase(this.$store);
    },
  },
};
</script>

<style scoped lang="scss">
.phase {
  position: relative;
}

.phase-chip {
  font-variant-numeric: tabular-nums;
  svg {
    color: #ffc94d;
  }
  &.night svg {
    color: #9db4ff;
  }
  &.open {
    border-color: var(--accent);
  }
}

.phase-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(300px, calc(100vw - 16px));
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  transform-origin: top right;
  z-index: 95;
}

.now {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  font-family: PiratesBay, sans-serif;
  font-size: 1.6em;
  svg {
    font-size: 0.8em;
    color: #ffc94d;
  }
  &.night svg {
    color: #9db4ff;
  }
}

.row {
  display: flex;
  gap: 8px;
  .btn {
    flex: 1;
    font-size: 0.85em;
    padding: 8px 10px;
  }
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 150ms,
    transform 150ms;
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.95) translateY(-4px);
}

@media (max-width: 600px) {
  .phase-panel {
    position: fixed;
    top: calc(max(8px, env(safe-area-inset-top)) + 48px);
    right: 8px;
  }
}

@media (max-height: 499.98px) {
  .phase-panel {
    position: fixed;
    top: 8px;
    right: calc(56px + env(safe-area-inset-right));
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
  }
  .phase-chip .label {
    display: none;
  }
}
</style>
