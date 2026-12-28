<template>
  <div v-if="visible" ref="root" class="timer">
    <button
      class="chip timer-chip"
      :class="{
        idle: !timer,
        low,
        done: timer && !remaining,
        paused: timer && !timer.running && remaining,
        flash,
      }"
      :title="chipTitle"
      :aria-label="chipTitle"
      @click="toggle"
    >
      <font-awesome-icon v-if="!timer" icon="stopwatch" />
      <template v-else>
        <svg class="ring" viewBox="0 0 24 24" aria-hidden="true">
          <circle class="track" cx="12" cy="12" r="9" />
          <circle
            class="bar"
            cx="12"
            cy="12"
            r="9"
            pathLength="100"
            :stroke-dashoffset="100 - progress * 100"
          />
        </svg>
        <span v-if="timer.label" class="label">{{ timer.label }}</span>
        <span class="time">{{ formatTime(remaining) }}</span>
        <font-awesome-icon
          v-if="!timer.running && remaining"
          class="state"
          icon="pause"
        />
      </template>
    </button>

    <Transition name="pop">
      <div
        v-if="ui.timerPanel && isStoryteller"
        class="timer-panel panel"
        @keydown.esc.stop="close"
      >
        <header>
          <h4>
            <font-awesome-icon icon="stopwatch" />
            Timer
          </h4>
        </header>

        <template v-if="timer">
          <div class="readout" :class="{ low, done: !remaining }">
            {{ formatTime(remaining) }}
          </div>
          <p class="status">
            {{ timer.label || "Timer" }} ·
            {{
              !remaining ? "time's up" : timer.running ? "running" : "paused"
            }}
          </p>
          <div class="row">
            <button
              v-if="remaining"
              class="btn primary"
              @click="timer.running ? pause() : resume()"
            >
              <font-awesome-icon :icon="timer.running ? 'pause' : 'play'" />
              {{ timer.running ? "Pause" : "Resume" }}
            </button>
            <button class="btn" @click="add(30)">+30 s</button>
            <button class="btn" @click="add(60)">+1 min</button>
          </div>
          <div class="row">
            <button class="btn ghost" @click="restart">
              <font-awesome-icon icon="rotate-left" />
              Restart
            </button>
            <button class="btn ghost" @click="clear">
              <font-awesome-icon icon="xmark" />
              Stop and hide
            </button>
          </div>
        </template>

        <template v-else>
          <div v-if="recent.length" class="field">
            <span>Recent</span>
            <div class="choices recent">
              <button
                v-for="item in recent"
                :key="item.label + item.seconds"
                @click="startRecent(item)"
              >
                <font-awesome-icon icon="play" />
                <span v-if="item.label" class="name">{{ item.label }}</span>
                <span class="length">{{
                  formatTime(item.seconds * 1000)
                }}</span>
              </button>
            </div>
          </div>
          <label class="field">
            <span>What for</span>
            <input
              ref="label"
              v-model="label"
              type="text"
              maxlength="30"
              placeholder="Optional label"
              @keydown.enter="start"
            />
          </label>
          <div class="choices labels">
            <button
              v-for="item in timerLabels"
              :key="item"
              :class="{ active: label === item }"
              @click="label = item"
            >
              {{ item }}
            </button>
          </div>
          <div class="field">
            <span>How long</span>
            <div class="duration">
              <button
                class="btn icon"
                aria-label="30 seconds less"
                :disabled="seconds <= 30"
                @click="seconds = Math.max(30, seconds - 30)"
              >
                <font-awesome-icon icon="minus" />
              </button>
              <input
                v-model="durationText"
                class="duration-input"
                type="text"
                inputmode="numeric"
                aria-label="Length, minutes or m:ss"
                @focus="$event.target.select()"
                @blur="readDuration"
                @keydown.enter.prevent="readDuration() && start()"
              />
              <button
                class="btn icon"
                aria-label="30 seconds more"
                @click="seconds = Math.min(7200, seconds + 30)"
              >
                <font-awesome-icon icon="plus" />
              </button>
            </div>
          </div>
          <div class="choices presets">
            <button
              v-for="preset in timerPresets"
              :key="preset"
              :class="{ active: seconds === preset }"
              @click="seconds = preset"
            >
              {{ preset / 60 }} min
            </button>
          </div>
          <button class="btn primary wide" @click="start">
            <font-awesome-icon icon="play" />
            Start
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { isTouch, ui, toast } from "../ui.js";
import {
  timerLabels,
  timerPresets,
  remainingOf,
  clock,
  formatTime,
  startTimer,
  pauseTimer,
  resumeTimer,
  addTime,
  finishTimer,
  clearTimer,
} from "../timer.js";
import { timerChime, primeAudio } from "../sound.js";

const loadRecent = () => {
  try {
    const recent = JSON.parse(localStorage.getItem("recentTimers") || "[]");
    return Array.isArray(recent) ? recent.slice(0, 4) : [];
  } catch {
    return [];
  }
};

const parseDuration = (text) => {
  const value = String(text).trim().toLowerCase().replace(",", ".");
  let seconds = 0;
  let match;
  if ((match = value.match(/^(\d{1,3}):(\d{1,2})$/))) {
    seconds = Number(match[1]) * 60 + Number(match[2]);
  } else if ((match = value.match(/^(\d+(?:\.\d+)?)\s*s(ec)?$/))) {
    seconds = Number(match[1]);
  } else if ((match = value.match(/^(\d+(?:\.\d+)?)\s*(m|min)?$/))) {
    seconds = Number(match[1]) * 60;
  }
  seconds = Math.round(seconds);
  return seconds >= 5 && seconds <= 7200 ? seconds : 0;
};

export default {
  data() {
    return {
      ui,
      timerLabels,
      timerPresets,
      now: clock(),
      interval: null,
      armed: false,
      flash: false,
      label: localStorage.getItem("timerLabel") || "",
      seconds: Number(localStorage.getItem("timerSeconds")) || 300,
      durationText: "",
      recent: loadRecent(),
    };
  },
  computed: {
    ...mapState(["grimoire", "session"]),
    ...mapState("players", ["players"]),
    timer() {
      return this.session.timer;
    },
    isStoryteller() {
      return !this.session.isSpectator;
    },
    visible() {
      return !!this.timer || (this.isStoryteller && this.players.length > 0);
    },
    remaining() {
      return remainingOf(this.timer, this.now);
    },
    progress() {
      if (!this.timer || !this.timer.duration) return 0;
      return Math.min(1, this.remaining / this.timer.duration);
    },
    low() {
      return (
        !!this.timer &&
        this.timer.running &&
        this.remaining > 0 &&
        this.remaining <= 10000
      );
    },
    chipTitle() {
      if (!this.timer) return "Start a timer";
      const what = this.timer.label || "Timer";
      return `${what}: ${formatTime(this.remaining)} left`;
    },
  },
  watch: {
    seconds: {
      immediate: true,
      handler(seconds) {
        this.durationText = formatTime(seconds * 1000);
      },
    },
    timer: {
      immediate: true,
      handler(timer) {
        this.now = clock();
        clearInterval(this.interval);
        this.interval = null;
        if (!timer) {
          this.armed = false;
          return;
        }
        if (timer.running) {
          if (remainingOf(timer) > 0) this.armed = true;
          this.interval = setInterval(this.tick, 200);
        } else if (!timer.remaining) {
          this.expire();
        }
      },
    },
    "ui.timerPanel"(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
      if (open && !this.timer && !isTouch()) {
        this.$nextTick(() => this.$refs.label && this.$refs.label.focus());
      }
    },
  },
  mounted() {
    document.addEventListener("pointerdown", primeAudio, { once: true });
  },
  beforeUnmount() {
    clearInterval(this.interval);
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
    document.removeEventListener("pointerdown", primeAudio);
  },
  methods: {
    formatTime,
    tick() {
      this.now = clock();
      if (!this.timer || !this.timer.running || this.remaining > 0) return;
      this.expire();
      if (this.isStoryteller) finishTimer(this.$store);
    },
    expire() {
      if (!this.armed) return;
      this.armed = false;
      this.flash = true;
      setTimeout(() => (this.flash = false), 4000);
      if (!this.grimoire.isMuted) timerChime();
      const what = this.timer && this.timer.label;
      toast(what ? `Time's up: ${what}` : "Time's up", { kind: "warn" });
    },
    toggle() {
      if (this.isStoryteller) ui.timerPanel = !ui.timerPanel;
    },
    close() {
      ui.timerPanel = false;
    },
    closeOnOutside(event) {
      if (this.$refs.root && !this.$refs.root.contains(event.target)) {
        this.close();
      }
    },
    readDuration() {
      const seconds = parseDuration(this.durationText);
      if (seconds) this.seconds = seconds;
      this.durationText = formatTime(this.seconds * 1000);
      return !!seconds;
    },
    start() {
      const label = this.label.trim();
      localStorage.setItem("timerLabel", label);
      localStorage.setItem("timerSeconds", this.seconds);
      this.remember(label, this.seconds);
      startTimer(this.$store, { label, duration: this.seconds * 1000 });
    },
    startRecent(item) {
      this.label = item.label;
      this.seconds = item.seconds;
      this.start();
    },
    remember(label, seconds) {
      this.recent = [
        { label, seconds },
        ...this.recent.filter(
          (item) => item.label !== label || item.seconds !== seconds,
        ),
      ].slice(0, 4);
      localStorage.setItem("recentTimers", JSON.stringify(this.recent));
    },
    restart() {
      startTimer(this.$store, {
        label: this.timer.label,
        duration: this.timer.duration,
      });
    },
    pause() {
      pauseTimer(this.$store);
    },
    resume() {
      resumeTimer(this.$store);
    },
    add(seconds) {
      addTime(this.$store, seconds * 1000);
    },
    clear() {
      clearTimer(this.$store);
    },
  },
};
</script>

<style scoped lang="scss">
.timer {
  position: relative;
}

.timer-chip {
  font-variant-numeric: tabular-nums;
  .ring {
    width: 20px;
    height: 20px;
    transform: rotate(-90deg);
    circle {
      fill: none;
      stroke-width: 3;
    }
    .track {
      stroke: rgba(255, 255, 255, 0.15);
    }
    .bar {
      stroke: var(--accent);
      stroke-dasharray: 100;
      stroke-linecap: round;
      transition: stroke-dashoffset 200ms linear;
    }
  }
  .label {
    opacity: 0.75;
    max-width: 120px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .time {
    font-weight: bold;
    min-width: 2.6em;
    text-align: right;
  }
  .state {
    opacity: 0.7;
  }
  &.idle {
    width: 40px;
    height: 40px;
    padding: 0;
    justify-content: center;
    font-size: 1em;
  }
  &.paused .bar {
    stroke: rgba(255, 255, 255, 0.5);
  }
  &.low {
    border-color: var(--warn);
    .bar {
      stroke: var(--warn);
    }
    .time {
      color: var(--warn);
      animation: blink 1s steps(2) infinite;
    }
  }
  &.done {
    border-color: var(--danger);
    .time {
      color: #ff5a5f;
    }
  }
  &.flash {
    animation: flash 0.5s ease-in-out 8 alternate;
  }
}

@keyframes blink {
  50% {
    opacity: 0.45;
  }
}

@keyframes flash {
  to {
    background: var(--danger);
    transform: scale(1.08);
  }
}

.timer-panel {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: min(320px, calc(100vw - 16px));
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transform-origin: top right;
  z-index: 95;
  header {
    h4 {
      margin: 0;
      font-size: 1em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
  }
}

.readout {
  font-size: 2.6em;
  font-weight: bold;
  line-height: 1;
  text-align: center;
  font-variant-numeric: tabular-nums;
  padding-top: 4px;
  &.low {
    color: var(--warn);
  }
  &.done {
    color: #ff5a5f;
  }
}

.status {
  margin: 0;
  text-align: center;
  font-size: 0.8em;
  color: rgba(255, 255, 255, 0.65);
}

.row {
  display: flex;
  gap: 6px;
  justify-content: center;
  flex-wrap: wrap;
  .btn {
    font-size: 0.85em;
  }
}

.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  > span {
    font-size: 0.75em;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: rgba(255, 255, 255, 0.55);
  }
  input {
    font: inherit;
    font-size: max(16px, 0.9em);
    color: white;
    padding: 7px 10px;
    border-radius: 8px;
    border: 1px solid rgba(255, 255, 255, 0.2);
    background: rgba(0, 0, 0, 0.35);
    outline: none;
    &:focus {
      border-color: var(--accent);
    }
  }
}

.choices {
  display: grid;
  gap: 6px;
  margin-top: -4px;
  &.labels {
    grid-template-columns: repeat(3, 1fr);
  }
  &.presets {
    grid-template-columns: repeat(3, 1fr);
  }
  &.recent {
    display: flex;
    flex-wrap: wrap;
    margin-top: 0;
    button {
      max-width: 100%;
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      overflow: hidden;
      svg {
        flex: none;
        width: 0.8em;
        opacity: 0.7;
      }
      .name {
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .length {
        margin-left: auto;
        font-variant-numeric: tabular-nums;
        opacity: 0.8;
      }
    }
  }
  button {
    font: inherit;
    font-size: 0.75em;
    color: white;
    padding: 4px 2px;
    white-space: nowrap;
    border-radius: 999px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
    cursor: pointer;
    &:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    &.active {
      background: var(--accent);
      border-color: transparent;
    }
  }
}

.duration {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  .duration-input {
    width: 0;
    flex: 1;
    min-width: 0;
    text-align: center;
    font-size: 1.7em;
    font-weight: bold;
    font-variant-numeric: tabular-nums;
    padding: 2px 6px;
    background: transparent;
    border-color: transparent;
    &:hover {
      border-color: rgba(255, 255, 255, 0.2);
    }
    &:focus {
      background: rgba(0, 0, 0, 0.35);
      border-color: var(--accent);
    }
  }
}

.wide {
  width: 100%;
  padding: 9px 16px;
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
  .timer-chip .label {
    display: none;
  }
  .timer-panel {
    position: fixed;
    top: calc(max(8px, env(safe-area-inset-top)) + 48px);
    right: 8px;
    max-height: calc(100dvh - 72px);
    overflow-y: auto;
  }
}

@media (max-height: 499.98px) {
  .timer-panel {
    position: fixed;
    top: 8px;
    right: calc(56px + env(safe-area-inset-right));
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
    padding: 10px 14px;
    gap: 7px;
  }
  .timer-panel header {
    display: none;
  }
  .timer-panel .wide {
    position: sticky;
    bottom: 0;
    flex: none;
  }
  .timer-chip .label {
    display: none;
  }
}

@media (hover: none) {
  .choices button {
    min-height: 40px;
    font-size: 0.85em;
  }
}
</style>
