<template>
  <div
    v-if="visible"
    class="chip phase-chip"
    :class="{ night, controls: isStoryteller }"
  >
    <button
      v-if="isStoryteller"
      class="step"
      :disabled="!session.phase"
      :title="previousLabel"
      :aria-label="previousLabel"
      @click="back"
    >
      <font-awesome-icon icon="chevron-left" />
    </button>
    <span class="now" :title="label" :aria-label="label">
      <MoonIcon v-if="night" :night="number" />
      <font-awesome-icon v-else icon="sun" />
      <span class="label" :class="{ bare: !number }">
        <span class="word">{{ night ? "Night" : "Day" }}</span>
        <template v-if="number">{{ number }}</template>
      </span>
    </span>
    <button
      v-if="isStoryteller"
      class="step"
      :title="nextLabel"
      :aria-label="nextLabel"
      @click="next"
    >
      <font-awesome-icon icon="chevron-right" />
    </button>
  </div>
</template>

<script>
import { mapState } from "vuex";
import MoonIcon from "./MoonIcon.vue";
import {
  isNightPhase,
  nextPhase,
  phaseLabel,
  phaseNumber,
  previousPhase,
} from "../phase.js";

export default {
  components: { MoonIcon },
  computed: {
    ...mapState(["session"]),
    ...mapState("players", ["players"]),
    isStoryteller() {
      return !this.session.isSpectator;
    },
    visible() {
      return this.session.phase > 0 || this.players.length > 0;
    },
    night() {
      return isNightPhase(this.session.phase);
    },
    label() {
      return phaseLabel(this.session.phase);
    },
    number() {
      return phaseNumber(this.session.phase);
    },
    previousLabel() {
      return phaseLabel(this.session.phase - 1);
    },
    nextLabel() {
      return phaseLabel(this.session.phase + 1);
    },
  },
  methods: {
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
.phase-chip {
  gap: 0;
  cursor: default;
  font-variant-numeric: tabular-nums;
  &:hover {
    background: var(--panel-bg);
  }
  &:active {
    transform: none;
  }
  &.controls {
    padding: 0;
  }
}

.now {
  width: 5.7em;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  > svg {
    flex: none;
    width: 1.15em;
    color: #ffc94d;
  }
  .night & > svg {
    color: #b9c8ff;
  }
}

.label {
  display: flex;
  justify-content: center;
  gap: 0.28em;
}

.step {
  align-self: stretch;
  width: 32px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  color: rgba(255, 255, 255, 0.7);
  background: none;
  cursor: pointer;
  transition:
    color 150ms,
    background 150ms;
  &:hover:not(:disabled) {
    color: white;
    background: rgba(255, 255, 255, 0.14);
  }
  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
}

@media (max-width: 600px), (max-height: 499.98px) {
  .label.bare {
    display: none;
  }
}

@media (max-width: 600px) {
  .now {
    width: 2.9em;
  }
  .word {
    display: none;
  }
}

@media (max-height: 499.98px) {
  .phase-chip {
    width: 42px;
    padding: 0;
    justify-content: center;
  }
  .now {
    width: 100%;
    height: 24px;
    gap: 3px;
  }
  .word {
    display: none;
  }
  .controls {
    flex-direction: column;
    height: auto;
    border-radius: 20px;
    .step {
      width: 100%;
      height: 34px;
    }
  }
}
</style>
