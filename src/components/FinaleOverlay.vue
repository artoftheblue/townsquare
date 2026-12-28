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
        :class="
          finale.shown
            ? [stage.role.team, stage.side && `turned-${stage.side}`]
            : 'waiting'
        "
      >
        <p class="who">{{ stage.name }}</p>
        <div class="flip">
          <Token
            v-if="finale.shown"
            :role="stage.role"
            :alignment="stage.side"
          />
          <Token v-else class="face-down" :role="{}" />
        </div>
        <strong v-if="finale.shown">{{ stage.role.name }}</strong>
        <strong v-else>&nbsp;</strong>
        <span v-if="finale.shown && stage.side" class="side">
          {{ stage.side }}
        </span>
      </div>
      <button
        v-if="finale.step === 'done'"
        type="button"
        class="continue"
        @click="tap"
      >
        <span class="keys">Press any key to continue</span>
        <span class="touch">Tap to continue</span>
      </button>
      <div v-else class="controls">
        <button type="button" class="btn ghost" @click="skip">Skip</button>
      </div>
    </div>
  </Transition>
</template>

<script>
import { mapState } from "vuex";
import Token from "./Token.vue";
import { ui } from "../ui.js";
import { seatName } from "../seats.js";
import { changedSide, sideOf } from "../alignment.js";
import { paceOf } from "../finale.js";
import { finaleCountdown, fanfare, bell, demonRoar } from "../sound.js";

const INTRO = 800;
const BEAT = 1000;
const WINNER = 2800;
const NAME = 0.4;
const ROLE = 0.6;
const LAST_NAME = 0.65;
const DEMON = 2000;

export default {
  components: { Token },
  data() {
    return { ui, timers: [] };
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
      if (at) this.run();
    },
    "ui.finale.step"(step) {
      this.pressed = false;
      if (step === "done") this.doneAt = performance.now();
    },
  },
  created() {
    this.voices = [];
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
    later(ms, fn) {
      this.timers.push(setTimeout(fn, ms));
    },
    clear() {
      this.timers.forEach(clearTimeout);
      this.timers = [];
      this.voices.forEach((voice) => voice.stop());
      this.voices = [];
    },
    sound(play) {
      if (this.grimoire.isMuted) return;
      const voice = play();
      if (voice) this.voices.push(voice);
    },
    run() {
      const { at, order, winner } = ui.finale;
      const live = () => ui.finale && ui.finale.at === at;
      const set = (changes) => live() && Object.assign(ui.finale, changes);
      const winnerAt = INTRO + 3 * BEAT;
      const revealAt = winnerAt + WINNER;
      const beats = [INTRO, INTRO + BEAT, INTRO + 2 * BEAT];
      this.sound(() =>
        finaleCountdown(
          beats.map((ms) => ms / 1000),
          (winnerAt - 80) / 1000,
        ),
      );
      this.later(INTRO, () => set({ step: "countdown", count: 3 }));
      this.later(INTRO + BEAT, () => set({ count: 2 }));
      this.later(INTRO + 2 * BEAT, () => set({ count: 1 }));
      this.later(winnerAt, () => {
        if (set({ step: "winner" })) this.sound(() => fanfare(winner));
      });
      this.later(revealAt, () => set({ step: "reveal" }));
      const pace = paceOf(ui.finale) * 1000;
      let due = performance.now() + revealAt + 500;
      const next = (ms, fn) => {
        due += ms;
        this.later(Math.max(due - performance.now(), pace * 0.3), fn);
      };
      const reveal = (step) => {
        if (!live()) return;
        if (step >= order.length) {
          set({ step: "done", current: -1 });
          return;
        }
        const index = order[step];
        set({ current: index, shown: false });
        const isLast = step === order.length - 1;
        next(pace * (isLast ? LAST_NAME : NAME), () => {
          const player = this.players[index];
          set({ shown: true, revealed: order.slice(0, step + 1) });
          const isDemon = player && player.role.team === "demon";
          const isEvil = player && sideOf(player) === "evil";
          this.sound(() =>
            isDemon ? demonRoar() : bell(isEvil ? "minion" : "townsfolk"),
          );
          next(pace * ROLE + (isDemon ? DEMON : 0), () => reveal(step + 1));
        });
      };
      this.later(revealAt + 500, () => reveal(0));
    },
    skip() {
      if (!ui.finale) return;
      this.clear();
      Object.assign(ui.finale, {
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
      if (performance.now() - this.doneAt > 350) this.close();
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
      this.pressed = ui.finale.step === "done";
    },
    onKeyup(event) {
      if (this.ignoresKey(event)) return;
      event.stopPropagation();
      if (ui.finale.step === "done") {
        if (this.pressed) this.close();
      } else if (event.key === "Escape") {
        this.skip();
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
  animation: stage-in 220ms ease-out both;
  position: absolute;
  left: 50%;
  top: calc(50% + 3vmin);
  transform: translate(-50%, -50%);
  width: clamp(210px, 36vmin, 320px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 24px 18px;
  border-radius: 24px;
  background: radial-gradient(
    ellipse at center,
    rgba(0, 0, 0, 0.78),
    rgba(0, 0, 0, 0.45) 65%,
    transparent 75%
  );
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
  &.traveler {
    --glow: #{$traveler};
  }
  &.fabled {
    --glow: #{$fabled};
  }
  &.turned-good {
    --glow: #{$townsfolk};
  }
  &.turned-evil {
    --glow: #{$demon};
  }
}

.side {
  position: absolute;
  top: 100%;
  padding: 1px 16px 2px;
  font-weight: bold;
  text-transform: capitalize;
  border-radius: 999px;
  background: var(--glow);
}

.who {
  margin: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: clamp(20px, 3.4vmin, 30px);
  color: white;
  text-shadow: 0 2px 6px black;
}

.flip {
  width: clamp(120px, 21vmin, 200px);
  perspective: 900px;
  :deep(.token) {
    width: 100%;
    font-size: 1.1em;
    cursor: default;
    box-shadow:
      0 0 46px var(--glow),
      0 10px 40px rgba(0, 0, 0, 0.8);
    animation: token-flip 850ms cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
  }
  :deep(.face-down) {
    animation: waiting 1.1s ease-in-out infinite alternate;
  }
  :deep(.ability) {
    display: none !important;
  }
}

.stage strong {
  font-family: PiratesBay, sans-serif;
  font-weight: normal;
  font-size: clamp(24px, 4.4vmin, 38px);
  line-height: 1.1;
  text-align: center;
  color: color-mix(in srgb, var(--glow) 65%, white);
  text-shadow:
    0 0 14px rgba(0, 0, 0, 0.9),
    0 2px 4px black;
  animation: name-in 600ms 300ms ease-out both;
}

.controls {
  position: absolute;
  right: max(16px, 2vw);
  bottom: max(16px, 3vh);
  pointer-events: auto;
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

@keyframes stage-in {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.92);
  }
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

@keyframes token-flip {
  0% {
    transform: rotateY(90deg) scale(0.7);
  }
  100% {
    transform: rotateY(0) scale(1);
  }
}

@keyframes waiting {
  from {
    box-shadow:
      0 0 18px rgba(255, 255, 255, 0.35),
      0 10px 40px rgba(0, 0, 0, 0.8);
  }
  to {
    box-shadow:
      0 0 52px rgba(255, 255, 255, 0.75),
      0 10px 40px rgba(0, 0, 0, 0.8);
  }
}

@keyframes name-in {
  from {
    opacity: 0;
    transform: translateY(8px);
  }
}
</style>
