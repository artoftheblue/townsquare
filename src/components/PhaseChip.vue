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
      <font-awesome-icon :icon="night ? 'moon' : 'sun'" />
      <span v-if="label" class="label">
        <span class="word">{{ night ? "Night" : "Day" }}&nbsp;</span
        >{{ number }}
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
import {
  isNightPhase,
  nextPhase,
  phaseLabel,
  phaseNumber,
  previousPhase,
} from "../phase.js";

export default {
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
    number() {
      return phaseNumber(this.session.phase);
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
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  svg {
    color: #ffc94d;
  }
  .night & svg {
    color: #9db4ff;
  }
}

.controls .label {
  min-width: 3.1em;
  text-align: center;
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

@media (max-width: 600px) {
  .controls {
    .word {
      display: none;
    }
    .label {
      min-width: 1.2em;
    }
  }
}

@media (max-height: 499.98px) {
  .phase-chip .word {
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
    .label {
      min-width: 0;
    }
  }
}
</style>
