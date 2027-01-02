<template>
  <Transition name="finale">
    <div
      v-if="finale"
      class="finale"
      :class="['step-' + finale.step, 'won-' + finale.winner]"
      role="dialog"
      aria-modal="true"
      :aria-label="early ? 'And the winner is' : title"
    >
      <div class="backdrop"></div>
      <div v-if="finale.step === 'winner'" class="flash"></div>
      <div v-if="finale.step === 'winner'" class="rays"></div>
      <p v-if="early" class="lead">And the winner is…</p>
      <div
        v-if="finale.step === 'countdown'"
        :key="finale.count"
        class="count-wrap"
      >
        <span class="ring"></span>
        <span class="count">{{ finale.count }}</span>
      </div>
      <h1 v-if="!early" class="title">
        <span>{{ title }}</span>
      </h1>
      <div v-if="finale.step === 'winner'" class="sparks">
        <i v-for="n in 32" :key="n" :style="spark(n)"></i>
      </div>
      <div
        v-if="stage"
        :key="finale.current"
        class="stage"
        :class="[
          stage.role.team,
          stage.side && `turned-${stage.side}`,
          { moving: finale.moving },
        ]"
      >
        <div
          v-if="!finale.shown"
          ref="flight"
          class="flight"
          :style="finale.moving ? flight : null"
        >
          <Token :role="stage.role" :alignment="stage.side" />
        </div>
        <p class="who">
          <strong>{{ stage.name }}</strong>
          <span>{{ stage.role.name }}</span>
        </p>
      </div>
      <button
        type="button"
        class="continue"
        :class="{ advance: finale.step !== 'done' }"
        @click="tap"
      >
        <span class="keys">Press any key to {{ verb }}</span>
        <span class="touch">Tap to {{ verb }}</span>
      </button>
    </div>
  </Transition>
</template>

<script>
import { mapState } from "vuex";
import Token from "./Token.vue";
import { ui } from "../ui.js";
import { seatName } from "../seats.js";
import { changedSide, sideOf } from "../alignment.js";
import { town } from "../layout.js";
import { finaleCountdown, fanfare, bell, demonRoar } from "../sound.js";

const INTRO = 800;
const BEAT = 1000;
const WINNER = 2800;
const OPENING = 500;
const HOLD = 0.45;
const LAST_HOLD = 0.65;
const FLIGHT = 0.25;
const DEMON = 2000;

export default {
  components: { Token },
  data() {
    return { ui, flight: null };
  },
  computed: {
    ...mapState(["grimoire"]),
    ...mapState("players", ["players"]),
    finale() {
      return ui.finale;
    },
    early() {
      return (
        !!this.finale &&
        (this.finale.step === "intro" || this.finale.step === "countdown")
      );
    },
    title() {
      return this.finale && this.finale.winner === "evil"
        ? "Evil wins"
        : "Good wins";
    },
    verb() {
      return this.finale.step === "done" ? "continue" : "advance";
    },
    stage() {
      const finale = this.finale;
      if (!finale || finale.step !== "reveal" || finale.current < 0) {
        return null;
      }
      const player = this.players[finale.current];
      if (!player || !player.role.id) return null;
      return {
        name: seatName(player, finale.current),
        role: player.role,
        side: changedSide(player),
      };
    },
  },
  watch: {
    "ui.finale.at"(at) {
      this.clear();
      this.pressed = false;
      if (at) this.run();
    },
    "ui.finale.step"(step) {
      if (step === "done") this.doneAt = performance.now();
    },
  },
  created() {
    this.voices = [];
    this.beats = [];
    this.timer = null;
    this.pressed = false;
    this.doneAt = 0;
  },
  mounted() {
    window.addEventListener("keydown", this.onKeydown, true);
    window.addEventListener("keyup", this.onKeyup, true);
  },
  beforeUnmount() {
    this.clear();
    window.removeEventListener("keydown", this.onKeydown, true);
    window.removeEventListener("keyup", this.onKeyup, true);
  },
  methods: {
    clear() {
      clearTimeout(this.timer);
      this.beats = [];
      this.hush();
    },
    hush() {
      this.voices.forEach((voice) => voice.stop());
      this.voices = [];
    },
    sound(play) {
      if (this.grimoire.isMuted) return;
      const voice = play();
      if (voice) this.voices.push(voice);
    },
    set(changes) {
      Object.assign(ui.finale, changes);
    },
    countIn() {
      const times = [INTRO, INTRO + BEAT, INTRO + 2 * BEAT];
      this.sound(() =>
        finaleCountdown(
          times.map((ms) => ms / 1000),
          (INTRO + 3 * BEAT - 80) / 1000,
        ),
      );
    },
    reveal(index, step) {
      const { order, pace } = ui.finale;
      const player = this.players[index];
      const isDemon = !!player && player.role.team === "demon";
      const isEvil = !!player && sideOf(player) === "evil";
      const length = pace * 1000;
      const hold = length * (step === order.length - 1 ? LAST_HOLD : HOLD);
      const flight = Math.min(Math.max(length * FLIGHT, 250), 900);
      return [
        [hold, () => this.set({ current: index, moving: false, shown: false })],
        [flight, () => this.takeOff(index, flight)],
        [
          Math.max(length - hold - flight, length * 0.25) +
            (isDemon ? DEMON : 0),
          () => {
            this.set({
              moving: true,
              shown: true,
              revealed: order.slice(0, step + 1),
            });
            this.sound(() =>
              isDemon ? demonRoar() : bell(isEvil ? "minion" : "townsfolk"),
            );
          },
        ],
      ];
    },
    takeOff(index, duration) {
      const from =
        this.$refs.flight && this.$refs.flight.getBoundingClientRect();
      const seat = town.layout && town.layout.seats[index];
      if (from && seat) {
        const x = seat.token.x - (from.left + from.width / 2);
        const y = seat.token.y - (from.top + from.height / 2);
        this.flight = {
          transform: `translate(${x}px, ${y}px) scale(${town.layout.token / from.width})`,
          transitionDuration: `${duration}ms`,
        };
      }
      this.set({ moving: true });
    },
    run() {
      const { order, winner } = ui.finale;
      const count = (count) => [
        BEAT,
        () => this.set({ step: "countdown", count }),
      ];
      this.beats = [
        [INTRO, () => this.countIn()],
        count(3),
        count(2),
        count(1),
        [
          WINNER,
          () => {
            this.set({ step: "winner" });
            this.sound(() => fanfare(winner));
          },
        ],
        [OPENING, () => this.set({ step: "reveal" })],
        ...order.flatMap(this.reveal),
        [0, () => this.set({ step: "done", current: -1 })],
      ];
      this.due = performance.now();
      this.play(0);
    },
    play(index) {
      clearTimeout(this.timer);
      if (!ui.finale || index >= this.beats.length) return;
      this.beat = index;
      const [length, begin] = this.beats[index];
      begin();
      this.due += length;
      const wait = Math.max(this.due - performance.now(), length * 0.6);
      this.timer = setTimeout(() => this.play(index + 1), wait);
    },
    advance() {
      const winner = 4;
      this.due = performance.now();
      if (this.beat < winner) {
        this.hush();
        this.play(winner);
      } else {
        this.play(this.beat + 1);
      }
    },
    skip() {
      if (!ui.finale) return;
      this.clear();
      this.set({
        step: "done",
        current: -1,
        revealed: [...ui.finale.order],
      });
    },
    close() {
      this.clear();
      ui.finale = null;
    },
    tap() {
      if (ui.finale.step !== "done") {
        this.advance();
      } else if (performance.now() - this.doneAt > 350) {
        this.close();
      }
    },
    ignoresKey({ key, ctrlKey, metaKey, altKey, target }) {
      return (
        !ui.finale ||
        ctrlKey ||
        metaKey ||
        altKey ||
        ["Shift", "Control", "Alt", "Meta", "PrintScreen"].includes(key) ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
      );
    },
    onKeydown(event) {
      if (this.ignoresKey(event)) return;
      event.preventDefault();
      this.pressed = true;
    },
    onKeyup(event) {
      if (this.ignoresKey(event)) return;
      event.stopPropagation();
      const { pressed } = this;
      this.pressed = false;
      if (!pressed) return;
      if (ui.finale.step === "done") {
        this.close();
      } else if (event.key === "Escape") {
        this.skip();
      } else {
        this.advance();
      }
    },
    spark(n) {
      return {
        "--angle": `${n * 11.25 + ((n * 37) % 9)}deg`,
        "--distance": `${26 + ((n * 13) % 20)}vmin`,
        "--size": `${4 + ((n * 7) % 6)}px`,
        animationDelay: `${((n * 23) % 10) * 18}ms`,
      };
    },
  },
};
</script>

<style scoped lang="scss">
@use "../vars.scss" as *;

.finale {
  --team: #{$townsfolk};
  --team-light: #bcd6ff;
  position: fixed;
  inset: 0;
  z-index: 240;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  pointer-events: none;
  &.won-evil {
    --team: #{$demon};
    --team-light: #ffb3a1;
  }
}

.backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    ellipse at center,
    rgba(18, 14, 30, 0.82),
    rgba(0, 0, 0, 0.96)
  );
  backdrop-filter: blur(3px);
  pointer-events: auto;
  transition:
    opacity 900ms ease,
    backdrop-filter 900ms ease;
  .step-reveal > & {
    opacity: 0.6;
    backdrop-filter: none;
    pointer-events: none;
  }
  .step-done > & {
    opacity: 0.3;
    backdrop-filter: none;
    pointer-events: none;
  }
}

.lead {
  position: absolute;
  top: 16%;
  margin: 0;
  font-family: PiratesBay, sans-serif;
  font-size: clamp(24px, 4.6vw, 46px);
  letter-spacing: 0.05em;
  color: rgba(255, 255, 255, 0.88);
  text-shadow: 0 0 18px rgba(0, 0, 0, 0.9);
  animation: lead-in 1200ms ease-out both;
}

.count-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(62vmin, 440px);
  aspect-ratio: 1;
  animation: shake 380ms ease-out;
}

.count {
  --drop: 0.094em;
  position: relative;
  top: calc(var(--drop) * -1);
  transform-origin: 50% calc(50% + var(--drop));
  font-family: PiratesBay, sans-serif;
  font-size: min(44vmin, 310px);
  line-height: 1;
  color: white;
  text-shadow:
    0 0 30px rgba(255, 214, 120, 0.9),
    0 0 80px rgba(255, 255, 255, 0.35);
  animation: count-in 1000ms cubic-bezier(0.15, 0.85, 0.35, 1) both;
}

.ring {
  position: absolute;
  inset: 8%;
  border-radius: 50%;
  border: 4px solid rgba(255, 236, 190, 0.8);
  box-shadow:
    0 0 40px rgba(255, 200, 90, 0.7),
    inset 0 0 40px rgba(255, 200, 90, 0.5);
  opacity: 0;
  animation: ring 1000ms ease-out both;
}

.flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle,
    rgba(255, 255, 255, 0.95),
    rgba(255, 255, 255, 0) 70%
  );
  opacity: 0;
  animation: flash 900ms ease-out;
}

.rays {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 220vmax;
  height: 220vmax;
  margin: -110vmax 0 0 -110vmax;
  background: repeating-conic-gradient(
    from 0deg,
    var(--team) 0deg 5deg,
    transparent 5deg 15deg
  );
  -webkit-mask-image: radial-gradient(circle, black 0, transparent 38%);
  mask-image: radial-gradient(circle, black 0, transparent 38%);
  opacity: 0.45;
  animation:
    rays-in 1400ms ease-out both,
    spin 30s linear infinite;
}

.title {
  position: absolute;
  left: 50%;
  top: 50%;
  margin: 0;
  font-family: PiratesBay, sans-serif;
  font-weight: normal;
  font-size: clamp(60px, 15vw, 180px);
  line-height: 1.1;
  white-space: nowrap;
  transform: translate(-50%, -50%);
  transition:
    top 900ms cubic-bezier(0.6, 0, 0.2, 1),
    transform 900ms cubic-bezier(0.6, 0, 0.2, 1);
  &:before {
    content: "";
    position: absolute;
    inset: -25% -12%;
    z-index: -1;
    border-radius: 50%;
    background: radial-gradient(
      ellipse at center,
      rgba(0, 0, 0, 0.8),
      rgba(0, 0, 0, 0.5) 45%,
      transparent 70%
    );
    opacity: 0;
    transition: opacity 900ms ease;
  }
  span {
    display: block;
    padding: 0 0.1em;
    background: linear-gradient(
      180deg,
      #fff 0%,
      var(--team-light) 35%,
      var(--team) 100%
    );
    -webkit-background-clip: text;
    background-clip: text;
    color: transparent;
    filter: drop-shadow(0 0 22px var(--team))
      drop-shadow(0 4px 0 rgba(0, 0, 0, 0.7));
    animation: slam 1000ms cubic-bezier(0.2, 1.3, 0.4, 1) both;
  }
  .step-reveal > & {
    top: calc(50% - clamp(150px, 23vmin, 210px));
    transform: translate(-50%, -50%) scale(0.42);
    @media (orientation: portrait) {
      top: max(80px, calc(50% - 62vw));
      transform: translate(-50%, -50%) scale(0.6);
    }
  }
  .step-done > & {
    transform: translate(-50%, -50%) scale(0.55);
  }
  .step-reveal > &:before,
  .step-done > &:before {
    opacity: 1;
  }
}

.sparks i {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--size);
  height: var(--size);
  border-radius: 50%;
  color: #ffd76a;
  background: currentColor;
  box-shadow: 0 0 10px currentColor;
  opacity: 0;
  animation: spark 1400ms cubic-bezier(0.1, 0.8, 0.3, 1) both;
  &:nth-child(even) {
    color: var(--team-light);
  }
}

.stage {
  --glow: white;
  position: absolute;
  left: 50%;
  top: calc(50% + 3vmin);
  transform: translate(-50%, -50%);
  width: clamp(150px, 27vmin, 250px);
  aspect-ratio: 1;
  &:before {
    content: "";
    position: absolute;
    inset: -30%;
    border-radius: 50%;
    background: radial-gradient(
      closest-side,
      rgba(0, 0, 0, 0.8),
      rgba(0, 0, 0, 0.5) 60%,
      transparent
    );
  }
  &.townsfolk {
    --glow: #{$townsfolk};
  }
  &.outsider {
    --glow: #{$outsider};
  }
  &.minion {
    --glow: #{$minion};
  }
  &.demon {
    --glow: #{$demon};
  }
  &.traveller {
    --glow: #{$traveller};
  }
  &.fabled {
    --glow: #{$fabled};
  }
  &.loric {
    --glow: #{$loric};
  }
  &.turned-good {
    --glow: #{$townsfolk};
  }
  &.turned-evil {
    --glow: #{$demon};
  }
}

.flight {
  width: 100%;
  z-index: 1;
  transition: transform 500ms cubic-bezier(0.55, 0, 0.3, 1);
  :deep(.token) {
    width: 100%;
    font-size: 1.2em;
    cursor: default;
    box-shadow:
      0 0 46px var(--glow),
      0 10px 40px rgba(0, 0, 0, 0.8);
    animation: token-in 420ms cubic-bezier(0.2, 0.9, 0.3, 1.25) both;
  }
  :deep(.ability) {
    display: none !important;
  }
}

.who {
  position: absolute;
  inset: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  text-shadow: 0 2px 8px black;
  opacity: 0;
  transition: opacity 250ms ease 120ms;
  .moving > & {
    opacity: 1;
  }
  strong {
    max-width: 130%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: clamp(26px, 5vmin, 48px);
    line-height: 1.15;
  }
  span {
    font-size: clamp(16px, 2.6vmin, 24px);
    color: color-mix(in srgb, var(--glow) 62%, white);
  }
}

.continue {
  position: absolute;
  inset: 0;
  padding: 0;
  border: 0;
  background: none;
  color: white;
  cursor: pointer;
  outline: none;
  pointer-events: auto;
  span {
    position: absolute;
    left: 50%;
    top: calc(50% + clamp(60px, 15vw, 180px) * 0.36 + 6px);
    transform: translateX(-50%);
    padding: 4px 18px;
    border-radius: 20px;
    background: radial-gradient(
      ellipse at center,
      rgba(0, 0, 0, 0.75),
      rgba(0, 0, 0, 0.45) 60%,
      transparent 75%
    );
    font-family: "Roboto Condensed", sans-serif;
    font-size: clamp(14px, 1.5vw, 19px);
    letter-spacing: 0.08em;
    white-space: nowrap;
    text-shadow: 0 1px 4px black;
    animation: continue 2.4s 500ms ease-in-out infinite both;
  }
  &.advance span {
    top: auto;
    bottom: max(14px, 3vh);
  }
  .step-reveal > & span {
    top: calc(50% + 3vmin + clamp(150px, 27vmin, 250px) / 2 + 12px);
    bottom: auto;
  }
  .touch {
    display: none;
  }
  @media (hover: none) {
    .keys {
      display: none;
    }
    .touch {
      display: block;
    }
  }
}

@keyframes continue {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

.finale-enter-active,
.finale-leave-active {
  transition: opacity 500ms ease;
}
.finale-enter-from,
.finale-leave-to {
  opacity: 0;
}

@keyframes lead-in {
  from {
    opacity: 0;
    transform: translateY(10px);
    letter-spacing: 0.3em;
  }
}

@keyframes count-in {
  0% {
    transform: scale(2.8);
    opacity: 0;
    filter: blur(12px);
  }
  22% {
    transform: scale(1);
    opacity: 1;
    filter: blur(0);
  }
  75% {
    transform: scale(0.94);
    opacity: 1;
  }
  100% {
    transform: scale(0.7);
    opacity: 0;
  }
}

@keyframes ring {
  0% {
    transform: scale(0.4);
    opacity: 0;
  }
  20% {
    opacity: 1;
  }
  100% {
    transform: scale(1.6);
    opacity: 0;
  }
}

@keyframes shake {
  20% {
    transform: translate(-7px, 3px);
  }
  40% {
    transform: translate(6px, -4px);
  }
  60% {
    transform: translate(-3px, 2px);
  }
  80% {
    transform: translate(2px, -1px);
  }
}

@keyframes flash {
  0% {
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes rays-in {
  from {
    opacity: 0;
  }
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes slam {
  0% {
    transform: scale(3.2);
    opacity: 0;
    letter-spacing: 0.4em;
  }
  60% {
    transform: scale(0.94);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    letter-spacing: 0.02em;
  }
}

@keyframes spark {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) rotate(var(--angle)) translateX(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(var(--angle))
      translateX(var(--distance)) scale(0.3);
  }
}

@keyframes token-in {
  from {
    opacity: 0;
    transform: scale(0.4) rotate(-14deg);
  }
}
</style>
