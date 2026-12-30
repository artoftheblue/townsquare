<template>
  <Transition name="clock">
    <div
      v-if="timer && timer.centre && spot"
      class="big-clock"
      :class="{ low, over, paused: !timer.running }"
      :style="place"
      role="timer"
    >
      <span v-if="timer.label" class="what">{{ timer.label }}</span>
      <span class="digits">{{ formatTime(remaining) }}</span>
    </div>
  </Transition>
</template>

<script>
import { mapState } from "vuex";
import { clockSpot, town } from "../layout.js";
import { clock, formatTime, remainingOf, secondsLeft } from "../timer.js";

export default {
  data() {
    return { now: clock(), interval: null };
  },
  computed: {
    ...mapState(["session"]),
    timer() {
      return this.session.timer;
    },
    remaining() {
      return remainingOf(this.timer, this.now);
    },
    over() {
      return secondsLeft(this.remaining) <= 0;
    },
    low() {
      return !this.over && this.remaining <= 10000;
    },
    spot() {
      return clockSpot(
        town.layout,
        [town.voteBox, town.infoBox, town.figure].filter(Boolean),
        this.session.nomination || [],
      );
    },
    place() {
      const { x, y, width, height } = this.spot;
      return {
        left: `${x}px`,
        top: `${y}px`,
        width: `${width}px`,
        height: `${height}px`,
        "--clock": `${width}px`,
      };
    },
  },
  watch: {
    timer: {
      immediate: true,
      handler(timer) {
        clearInterval(this.interval);
        this.now = clock();
        if (!timer || !timer.centre || !timer.running) return;
        this.interval = setInterval(() => (this.now = clock()), 100);
      },
    },
  },
  beforeUnmount() {
    clearInterval(this.interval);
  },
  methods: { formatTime },
};
</script>

<style scoped lang="scss">
.big-clock {
  position: absolute;
  z-index: 61;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transform: translate(-50%, -50%);
  color: white;
  line-height: 1;
  white-space: nowrap;
  pointer-events: none;
  transition:
    top 400ms ease,
    left 400ms ease,
    width 400ms ease;
  &:before {
    content: "";
    position: absolute;
    inset: -12% -8%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      rgba(0, 0, 0, 0.72),
      rgba(0, 0, 0, 0.42) 65%,
      transparent
    );
  }
}

.what {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: max(11px, calc(var(--clock) * 0.075));
  line-height: 1.25;
  color: rgba(255, 255, 255, 0.8);
}

.digits {
  font-size: calc(var(--clock) * 0.3);
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 0.35em rgba(0, 0, 0, 0.9);
  .low & {
    color: #ffc04d;
    animation: beat 1s ease-out infinite;
  }
  .over & {
    color: #ff4d52;
    text-shadow:
      0 0 0.35em rgba(0, 0, 0, 0.9),
      0 0 0.5em rgba(255, 40, 40, 0.75);
    animation: beat 1s ease-out infinite;
  }
  .paused & {
    opacity: 0.6;
    animation: none;
  }
}

@keyframes beat {
  0% {
    transform: scale(1.12);
  }
  45% {
    transform: scale(1);
  }
}

.clock-enter-active,
.clock-leave-active {
  transition: opacity 300ms ease;
}
.clock-enter-from,
.clock-leave-to {
  opacity: 0;
}
</style>
