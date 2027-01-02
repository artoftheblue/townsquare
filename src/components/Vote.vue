<template>
  <div id="vote" ref="figure" :style="centreStyle">
    <div class="arrows">
      <span class="nominee" :style="nomineeStyle"></span>
      <span class="nominator" :style="nominatorStyle"></span>
    </div>
    <div ref="overlay" class="overlay" :class="{ raising: canRaise }">
      <audio :src="countdownSound" preload="auto"></audio>
      <p class="headline">
        <em class="blue">{{ nominatorName }}</em> nominated
        <em>{{ nomineeName }}</em>
      </p>
      <p v-if="isSecret" class="tally">The vote is secret</p>
      <p v-else class="tally">
        <strong>{{ voteCount }}</strong>
        vote{{ voteCount !== 1 ? "s" : "" }} in favour
      </p>
      <button
        v-if="canRaise"
        type="button"
        class="hand"
        :class="{ up: currentVote }"
        :aria-label="handLabel"
        :aria-pressed="currentVote > 0"
        @click="vote(nextVote(currentVote, player))"
      >
        <span class="palm">
          <font-awesome-icon :icon="handIcon" />
        </span>
        <span class="word">{{ handLabel }}</span>
      </button>
      <span class="majority">majority {{ majority }}</span>

      <template v-if="!session.isSpectator">
        <p v-if="emptySeats && !hasStarted" class="hint warn">
          <font-awesome-icon icon="triangle-exclamation" />
          {{ emptySeats }} empty seat{{ emptySeats > 1 ? "s" : "" }}
        </p>
        <div v-if="!hasStarted" class="speed">
          <span>Time per player</span>
          <RangeSlider
            :model-value="session.votingSpeed / 1000"
            :min="0.5"
            :max="6"
            :step="0.1"
            label="Time per player"
            @update:model-value="setVotingSpeed"
          />
          <output>{{ speedLabel }} s</output>
        </div>
        <div class="actions">
          <template v-if="!session.isVoteInProgress">
            <button class="btn primary" @click="countdown">
              <font-awesome-icon icon="hourglass-start" />Countdown
            </button>
            <button class="btn" @click="start">
              <font-awesome-icon icon="play" />
              {{ session.lockedVote ? "Restart" : "Start" }}
            </button>
          </template>
          <template v-else>
            <button
              class="btn primary"
              :disabled="!session.lockedVote"
              @click="pause"
            >
              <font-awesome-icon :icon="voteTimer ? 'pause' : 'play'" />
              {{ voteTimer ? "Pause" : "Resume" }}
            </button>
            <button class="btn" @click="stop">
              <font-awesome-icon icon="rotate-left" />Reset
            </button>
          </template>
          <button class="btn danger" @click="finish">
            <font-awesome-icon icon="xmark" />Close
          </button>
        </div>
        <div v-if="nominee.role.team !== 'traveller'" class="actions">
          <button
            class="btn ghost mark"
            :class="{ on: isMarked }"
            @click="toggleMarked"
          >
            <font-awesome-icon :icon="isMarked ? 'eraser' : 'skull'" />
            {{ isMarked ? "Remove the mark" : "Mark for execution" }}
          </button>
        </div>
      </template>
      <p v-else-if="canRaise && !session.isVoteInProgress" class="hint">
        {{ speedLabel }} seconds between votes
      </p>
      <p
        v-else-if="session.isSpectator && !session.isWatching && !player"
        class="hint"
      >
        Claim a seat to vote.
      </p>
    </div>
    <transition name="blur">
      <div
        v-if="session.isVoteInProgress && !session.lockedVote"
        class="countdown"
      >
        <span>3</span>
        <span>2</span>
        <span>1</span>
        <span>GO</span>
        <audio
          :autoplay="!grimoire.isMuted"
          :src="countdownSound"
          :muted="grimoire.isMuted"
          @loadedmetadata="varyPitch"
        ></audio>
      </div>
    </transition>
  </div>
</template>

<script>
import { mapGetters, mapState } from "vuex";
import { seatName } from "../seats.js";
import { offCentre, town } from "../layout.js";
import { varyPitch } from "../sound.js";
import { isVoteSecret, mostVotes, nextVote } from "../votes.js";
import RangeSlider from "./RangeSlider.vue";
import countdownSound from "../assets/sounds/countdown.mp3";

const edges = ({ left, top, right, bottom }) => ({ left, top, right, bottom });

export default {
  components: { RangeSlider },
  computed: {
    ...mapState("players", ["players"]),
    ...mapState(["session", "grimoire"]),
    ...mapGetters({ alive: "players/alive" }),
    nominator: function () {
      return this.players[this.session.nomination[0]];
    },
    nominatorName() {
      return seatName(this.nominator, this.session.nomination[0]);
    },
    nomineeName() {
      return seatName(this.nominee, this.session.nomination[1]);
    },
    speedLabel() {
      return Math.round(this.session.votingSpeed / 100) / 10;
    },
    majority() {
      const count =
        this.nominee.role.team === "traveller"
          ? this.players.length
          : this.alive;
      return Math.ceil(count / 2);
    },
    isMarked() {
      return this.session.markedPlayer === this.session.nomination[1];
    },
    isTallied() {
      return (
        !!this.session.nomination &&
        this.session.lockedVote > this.players.length
      );
    },
    deadVoters() {
      return this.ghosts.filter(
        (player) =>
          player.isDead && this.session.votes[this.players.indexOf(player)],
      );
    },
    centreStyle: () => offCentre(),
    nominatorStyle: function () {
      return {
        transform: `rotate(${this.angleOf(this.session.nomination[0])}deg)`,
        transitionDuration: this.session.votingSpeed - 100 + "ms",
      };
    },
    nominee: function () {
      return this.players[this.session.nomination[1]];
    },
    nomineeStyle: function () {
      const players = this.players.length;
      const nomination = this.session.nomination[1];
      const lock = this.session.lockedVote;
      const rotation = this.angleOf(nomination + Math.min(lock, players));
      return {
        transform: `rotate(${rotation}deg)`,
        transitionDuration: this.session.votingSpeed - 100 + "ms",
      };
    },
    player: function () {
      return this.players.find((p) => p.id === this.session.playerId);
    },
    currentVote: function () {
      const index = this.players.findIndex(
        (p) => p.id === this.session.playerId,
      );
      return Number(this.session.votes[index]) || 0;
    },
    canVote: function () {
      if (!this.player) return false;
      if (this.player.isVoteless && this.nominee.role.team !== "traveller")
        return false;
      const session = this.session;
      const players = this.players.length;
      const index = this.players.indexOf(this.player);
      const indexAdjusted =
        (index - 1 + players - session.nomination[1]) % players;
      return indexAdjusted >= session.lockedVote - 1;
    },
    handLabel() {
      return ["Hand down", "Hand raised", "Both hands raised"][
        this.currentVote
      ];
    },
    handIcon() {
      return ["hand-fist", "hand", "hands"][this.currentVote];
    },
    isSecret() {
      return isVoteSecret(this.session);
    },
    hasStarted() {
      return this.session.isVoteInProgress || this.session.lockedVote > 0;
    },
    emptySeats() {
      return this.session.sessionId
        ? this.players.filter(({ id, connected }) => !id || !connected).length
        : 0;
    },
    canRaise() {
      return this.session.isSpectator && this.canVote;
    },
    voteCount: function () {
      const nomination = this.session.nomination[1];
      const votes = this.players.map(
        (_, index) => Number(this.session.votes[index]) || 0,
      );
      const reorder = [
        ...votes.slice(nomination + 1),
        ...votes.slice(0, nomination + 1),
      ];
      return (
        this.session.lockedVote
          ? reorder.slice(0, this.session.lockedVote - 1)
          : reorder
      ).reduce((a, b) => a + b, 0);
    },
  },
  data() {
    return {
      countdownSound,
      ghosts: [],
      spent: [],
      voteTimer: null,
    };
  },
  watch: {
    centreStyle: { flush: "post", handler: "measure" },
    isTallied(isTallied) {
      const { session, nominee, players } = this;
      if (session.isSpectator || !session.nomination) return;
      const isExile = nominee.role.team === "traveller";
      this.ghosts =
        isTallied && !isExile ? players.filter(({ isDead }) => isDead) : [];
    },
    deadVoters(voters) {
      if (this.session.isSpectator || !this.session.nomination) return;
      this.spent
        .filter((player) => !voters.includes(player))
        .forEach((player) => this.setVoteless(player, false));
      const spending = voters.filter(({ isVoteless }) => !isVoteless);
      spending.forEach((player) => this.setVoteless(player, true));
      this.spent = [
        ...this.spent.filter((player) => voters.includes(player)),
        ...spending,
      ];
    },
  },
  mounted() {
    this.observer = new ResizeObserver(this.measure);
    this.observer.observe(this.$refs.overlay);
    this.observer.observe(this.$refs.figure);
    window.addEventListener("resize", this.remeasure);
  },
  beforeUnmount() {
    this.observer.disconnect();
    window.removeEventListener("resize", this.remeasure);
    town.votePanel = 0;
    town.voteBox = null;
    town.figure = null;
  },
  methods: {
    nextVote,
    varyPitch,
    remeasure() {
      town.votePanel = 0;
      this.measure();
    },
    measure() {
      const { overlay } = this.$refs;
      if (!overlay) return;
      const isDocked = getComputedStyle(overlay).position === "fixed";
      const box = overlay.getBoundingClientRect();
      town.votePanel = isDocked
        ? Math.max(town.votePanel, overlay.offsetHeight + 16)
        : 0;
      town.voteBox = isDocked ? null : edges(box);
      town.figure = isDocked
        ? edges(this.$refs.figure.getBoundingClientRect())
        : null;
    },
    angleOf(position) {
      const count = this.players.length;
      const seat = town.layout && town.layout.seats[position % count];
      if (!seat) return 0;
      return Math.round(seat.angle) + 360 * Math.floor(position / count);
    },
    setVoteless(player, value) {
      this.$store.commit("players/update", {
        player,
        property: "isVoteless",
        value,
      });
    },
    countdown() {
      this.$store.commit("session/lockVote", 0);
      this.$store.commit("session/setVoteInProgress", true);
      this.voteTimer = setInterval(() => {
        this.start();
      }, 4000);
    },
    start() {
      this.$store.commit("session/lockVote", 1);
      this.$store.commit("session/setVoteInProgress", true);
      clearInterval(this.voteTimer);
      this.voteTimer = setInterval(() => {
        this.$store.commit("session/lockVote");
        if (this.session.lockedVote > this.players.length) {
          clearInterval(this.voteTimer);
          this.$store.commit("session/setVoteInProgress", false);
        }
      }, this.session.votingSpeed);
    },
    pause() {
      if (this.voteTimer) {
        clearInterval(this.voteTimer);
        this.voteTimer = null;
      } else {
        this.voteTimer = setInterval(() => {
          this.$store.commit("session/lockVote");
          if (this.session.lockedVote > this.players.length) {
            clearInterval(this.voteTimer);
            this.$store.commit("session/setVoteInProgress", false);
          }
        }, this.session.votingSpeed);
      }
    },
    stop() {
      clearInterval(this.voteTimer);
      this.voteTimer = null;
      this.$store.commit("session/setVoteInProgress", false);
      this.$store.commit("session/lockVote", 0);
    },
    finish() {
      clearInterval(this.voteTimer);
      this.$store.commit("session/addHistory", this.players);
      this.$store.commit("session/nomination");
    },
    vote(vote) {
      if (!this.canVote || this.currentVote === vote) return;
      const index = this.players.indexOf(this.player);
      this.$store.commit("session/voteSync", [index, vote]);
    },
    raise() {
      this.vote(Math.min(this.currentVote + 1, mostVotes(this.player)));
    },
    setVotingSpeed(seconds) {
      this.$store.commit(
        "session/setVotingSpeed",
        Math.round(seconds * 10) * 100,
      );
    },
    toggleRun() {
      if (!this.session.isVoteInProgress) {
        this.start();
      } else if (this.session.lockedVote) {
        this.pause();
      }
    },
    toggleMarked() {
      if (this.nominee.role.team === "traveller") return;
      this.$store.commit(
        "session/setMarkedPlayer",
        this.isMarked ? -1 : this.session.nomination[1],
      );
    },
  },
};
</script>

<style lang="scss" scoped>
@use "../vars.scss" as *;

#vote {
  position: absolute;
  width: 20%;
  z-index: 20;
  display: flex;
  align-items: center;
  align-content: center;
  justify-content: center;
  background: url("../assets/demon-head.webp") center center no-repeat;
  background-size: auto 75%;
  text-align: center;
  text-shadow:
    0 1px 2px #000000,
    0 -1px 2px #000000,
    1px 0 2px #000000,
    -1px 0 2px #000000;

  &:after {
    content: " ";
    padding-bottom: 100%;
    display: block;
  }

  em {
    color: $demon;
    font-style: normal;
    font-weight: bold;
    &.blue {
      color: $townsfolk;
    }
  }
}

.overlay {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex: none;
  width: max-content;
  max-width: min(380px, 92vw);

  p {
    margin: 0;
  }

  .headline {
    font-size: 1.05em;
    line-height: 1.2;
  }

  .tally {
    strong {
      color: $townsfolk;
      font-size: 1.3em;
    }
  }

  .majority {
    margin-top: -6px;
    font-size: 0.75em;
    color: rgba(255, 255, 255, 0.75);
  }

  .hand {
    flex: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 0;
    font: inherit;
    color: white;
    text-shadow: inherit;
    background: none;
    border: 0;
    outline: none;
    cursor: pointer;
    touch-action: manipulation;
  }

  .palm {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 64px;
    height: 64px;
    font-size: 30px;
    color: rgba(255, 255, 255, 0.85);
    background: rgba(14, 14, 20, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.25);
    border-radius: 50%;
    transition:
      background 150ms,
      transform 100ms;
  }

  .hand {
    @media (hover: hover) {
      &:hover .palm {
        background: rgba(40, 40, 52, 0.95);
      }
    }
    &.up .palm {
      color: white;
      background: var(--danger);
      border-color: transparent;
    }
    &:active .palm {
      transform: scale(0.94);
    }
    &:focus-visible .palm {
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
    }
  }

  .hint {
    font-size: 0.8em;
    color: rgba(255, 255, 255, 0.8);
    &.warn {
      color: var(--warn);
    }
  }

  .speed {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.8em;
    span,
    output {
      flex: none;
    }
    output {
      min-width: 2.6em;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
    text-shadow: none;
  }

  .btn {
    font-size: 0.8em;
    padding: 5px 12px;
    gap: 6px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
    &:not(.primary):not(.danger) {
      background: rgba(14, 14, 20, 0.85);
      border-color: transparent;
      &:hover {
        background: rgba(40, 40, 52, 0.95);
      }
    }
  }

  .mark {
    font-size: 0.72em;
    &.on {
      border-color: $demon;
      color: #ff8a8a;
    }
  }
}

@media (max-width: 600px) {
  #vote {
    width: 32%;
    z-index: 60;
    filter: none;
  }
  .overlay {
    width: auto;
    max-width: none;
    position: fixed;
    left: 8px;
    right: 8px;
    bottom: max(8px, env(safe-area-inset-bottom));
    padding: 12px 14px;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    border-radius: var(--radius);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(8px);
    text-shadow: none;
    flex-flow: row wrap;
    justify-content: center;
    gap: 8px 14px;

    .majority {
      align-self: center;
      margin: 0;
    }
    .hint {
      flex: 1 0 100%;
    }
    .speed {
      flex: 1 0 100%;
      justify-content: center;
    }
    .btn {
      font-size: 0.85em;
      padding: 8px 14px;
      &:not(.primary):not(.danger) {
        border-color: rgba(255, 255, 255, 0.15);
      }
    }
    .actions {
      width: 100%;
      .btn {
        flex: 1 1 0;
      }
    }
  }
}

@media (max-width: 600px), (max-height: 499.98px) {
  .overlay .hand .word {
    display: none;
  }
}

@media (max-width: 600px) {
  .overlay.raising {
    display: grid;
    grid-template:
      "headline hand" auto
      "tally hand" auto
      "hint majority" auto / 1fr auto;
    align-items: center;
    gap: 4px 14px;
    text-align: left;
    .headline {
      grid-area: headline;
      align-self: end;
    }
    .tally {
      grid-area: tally;
      align-self: start;
    }
    .hint {
      grid-area: hint;
    }
    .hand {
      grid-area: hand;
      justify-self: center;
    }
    .majority {
      grid-area: majority;
      justify-self: center;
    }
  }
}

@media (max-height: 499.98px) {
  .overlay {
    gap: 4px;
    font-size: 0.9em;
    max-width: 300px;
  }
  .overlay .palm {
    width: 52px;
    height: 52px;
    font-size: 24px;
  }
  .overlay .majority {
    margin-top: -2px;
  }
}

@keyframes arrow-cw {
  0% {
    opacity: 0;
    transform: rotate(-180deg);
  }
  100% {
    opacity: 1;
    transform: rotate(0deg);
  }
}

@keyframes arrow-ccw {
  0% {
    opacity: 0;
    transform: rotate(180deg);
  }
  100% {
    opacity: 1;
    transform: rotate(0deg);
  }
}

.arrows {
  position: absolute;
  display: flex;
  height: 150%;
  width: 25%;
  pointer-events: none;
  span {
    position: absolute;
    width: 100%;
    height: 100%;
    transition: transform 2.9s ease-in-out;
  }
  span:before {
    content: " ";
    width: 100%;
    height: 100%;
    display: block;
    background-size: auto 100%;
    background-repeat: no-repeat;
    background-position: center center;
    position: absolute;
    filter: drop-shadow(0px 0px 3px #000);
  }
  .nominator:before {
    background-image: url("../assets/clock-small.webp");
    animation: arrow-ccw 1s ease-out;
  }
  .nominee:before {
    background-image: url("../assets/clock-big.webp");
    animation: arrow-cw 1s ease-out;
  }
}

@keyframes countdown {
  0% {
    transform: scale(1.5);
    opacity: 0;
    filter: blur(20px);
  }
  10% {
    opacity: 1;
  }
  50% {
    transform: scale(1);
    filter: blur(0);
  }
  90% {
    color: $townsfolk;
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

@keyframes countdown-go {
  0% {
    transform: scale(1.5);
    opacity: 0;
    filter: blur(20px);
  }
  10% {
    opacity: 1;
  }
  50% {
    transform: scale(1);
    filter: blur(0);
  }
  90% {
    color: $demon;
    opacity: 1;
  }
  100% {
    opacity: 0;
  }
}

.countdown {
  display: flex;
  position: absolute;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  audio {
    height: 0;
    width: 0;
    visibility: hidden;
  }
  span {
    position: absolute;
    font-size: 8em;
    font-weight: bold;
    opacity: 0;
  }
  span:nth-child(1) {
    animation: countdown 1100ms normal forwards;
  }
  span:nth-child(2) {
    animation: countdown 1100ms normal forwards 1000ms;
  }
  span:nth-child(3) {
    animation: countdown 1100ms normal forwards 2000ms;
  }
  span:nth-child(4) {
    animation: countdown-go 1100ms normal forwards 3000ms;
  }
}
</style>
