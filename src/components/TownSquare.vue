<template>
  <div
    id="townsquare"
    ref="square"
    class="square"
    :class="{
      public: grimoire.isPublic && !ui.finale,
      spectator: session.isSpectator,
      vote: session.nomination,
    }"
  >
    <div class="board">
      <ul
        class="circle"
        :class="{ tight: layout.compact && layout.token < 66 }"
      >
        <Player
          v-for="(player, index) in players"
          :key="index"
          :player="player"
          :style="seatStyle(index)"
          :class="{
            'tip-left': index <= players.length / 2,
            from: Math.max(swap, move, nominate) === index,
            swap: swap > -1,
            move: move > -1,
            nominate: nominate > -1,
            'pile-right': corners[index].side > 0,
          }"
          @trigger="handleTrigger(index, $event)"
          @pointerenter="hovered = index"
          @pointerleave="hovered = -1"
        ></Player>
      </ul>

      <ReminderLayer
        v-if="players.length"
        :layout="layout"
        :blocked="blocked"
        :corners="corners"
        :hovered="hovered"
      ></ReminderLayer>
    </div>

    <div
      v-if="players.length"
      ref="bluffs"
      class="bluffs"
      :class="{ closed: !isBluffsOpen }"
    >
      <h3>
        <span v-if="session.isSpectator">Other characters</span>
        <span v-else>Demon bluffs</span>
        <button
          class="fold-button"
          aria-label="Fold"
          @click.stop="toggleBluffs"
        >
          <font-awesome-icon icon="minus" class="fold" />
          <font-awesome-icon icon="plus" class="unfold" />
        </button>
      </h3>
      <ul>
        <li
          v-for="index in bluffSize"
          :key="index"
          @click="openRoleModal(index * -1)"
        >
          <Token :role="bluffs[index - 1]"></Token>
        </li>
      </ul>
    </div>

    <div
      v-if="fabled.length"
      ref="fabled"
      class="fabled"
      :class="{ closed: !isFabledOpen }"
    >
      <h3>
        <span>Fabled</span>
        <button
          class="fold-button"
          aria-label="Fold"
          @click.stop="toggleFabled"
        >
          <font-awesome-icon icon="minus" class="fold" />
          <font-awesome-icon icon="plus" class="unfold" />
        </button>
      </h3>
      <ul>
        <li
          v-for="(role, index) in fabled"
          :key="index"
          @click="removeFabled(index)"
        >
          <div
            v-if="showNightOrder && nightOrder.get(role).first"
            class="night-order first"
          >
            <em>{{ nightOrder.get(role).first }}</em>
            <span v-if="role.firstNightReminder">{{
              role.firstNightReminder
            }}</span>
          </div>
          <div
            v-if="showNightOrder && nightOrder.get(role).other"
            class="night-order other"
          >
            <em>{{ nightOrder.get(role).other }}</em>
            <span v-if="role.otherNightReminder">{{
              role.otherNightReminder
            }}</span>
          </div>
          <Token :role="role"></Token>
        </li>
      </ul>
    </div>

    <ReminderModal :player-index="selectedPlayer"></ReminderModal>
    <RoleModal :player-index="selectedPlayer"></RoleModal>
  </div>
</template>

<script>
import { askConfirm, ui } from "../ui.js";
import { mapGetters, mapState } from "vuex";
import { arrange, pileCorners, town } from "../layout.js";
import Player from "./Player.vue";
import ReminderLayer from "./ReminderLayer.vue";
import Token from "./Token.vue";
import ReminderModal from "./modals/ReminderModal.vue";
import RoleModal from "./modals/RoleModal.vue";

export default {
  components: {
    Player,
    ReminderLayer,
    Token,
    RoleModal,
    ReminderModal,
  },
  computed: {
    ...mapGetters({ nightOrder: "players/nightOrder" }),
    ...mapGetters(["showNightOrder"]),
    ...mapState(["grimoire", "roles", "session"]),
    ...mapState("players", ["players", "bluffs", "fabled"]),
    layout() {
      const { width, height, votePanel } = town;
      const { bluffs } = this.boxes;
      const narrow = width < 700;
      return arrange({
        width,
        height,
        count: this.players.length,
        zoom: this.grimoire.zoom,
        bottom: Math.max(
          votePanel,
          narrow && bluffs ? height - bluffs.top + 8 : 0,
        ),
        left: bluffs ? bluffs.right : 0,
      });
    },
    corners() {
      return pileCorners(this.layout, this.blocked);
    },
    blocked() {
      return [...Object.values(this.boxes), town.voteBox].filter(Boolean);
    },
  },
  data() {
    return {
      ui,
      boxes: {},
      hovered: -1,
      selectedPlayer: 0,
      bluffSize: 3,
      swap: -1,
      move: -1,
      nominate: -1,
      isBluffsOpen: true,
      isFabledOpen: true,
    };
  },
  watch: {
    layout: {
      immediate: true,
      handler(layout) {
        town.layout = layout;
      },
    },
    "players.length": { flush: "post", handler: "observe" },
    "fabled.length": { flush: "post", handler: "observe" },
  },
  mounted() {
    this.observer = new ResizeObserver(this.measure);
    this.observe();
  },
  beforeUnmount() {
    this.observer.disconnect();
  },
  methods: {
    observe() {
      const { square, bluffs, fabled } = this.$refs;
      this.observer.disconnect();
      [square, bluffs, fabled, document.querySelector(".status-bar")]
        .filter(Boolean)
        .forEach((element) => this.observer.observe(element));
      this.measure();
    },
    measure() {
      const { square, bluffs, fabled } = this.$refs;
      if (!square) return;
      const boxOf = (element) =>
        element && {
          left: element.offsetLeft,
          top: element.offsetTop,
          right: element.offsetLeft + element.offsetWidth,
          bottom: element.offsetTop + element.offsetHeight,
        };
      const origin = square.getBoundingClientRect();
      const bar = document.querySelector(".status-bar");
      const box = bar && bar.getBoundingClientRect();
      town.width = square.offsetWidth;
      town.height = square.offsetHeight;
      this.boxes = {
        bluffs: boxOf(bluffs),
        fabled: boxOf(fabled),
        bar: box && {
          left: box.left - origin.left,
          top: box.top - origin.top,
          right: box.right - origin.left,
          bottom: box.bottom - origin.top,
        },
      };
    },
    seatStyle(index) {
      const { seats, token, nameSize } = this.layout;
      const seat = seats[index];
      return {
        left: `${seat.left}px`,
        top: `${seat.top}px`,
        width: `${token}px`,
        "--seat": index,
        "--layer": index <= seats.length / 2 ? seats.length - index : index,
        "--token": `${token}px`,
        "--name-size": `${nameSize}px`,
      };
    },
    toggleBluffs() {
      this.isBluffsOpen = !this.isBluffsOpen;
    },
    toggleFabled() {
      this.isFabledOpen = !this.isFabledOpen;
    },
    removeFabled(index) {
      if (this.session.isSpectator) return;
      this.$store.commit("players/setFabled", { index });
    },
    handleTrigger(playerIndex, [method, params]) {
      if (typeof this[method] === "function") {
        this[method](playerIndex, params);
      }
    },
    claimSeat(playerIndex) {
      if (!this.session.isSpectator) return;
      if (this.session.playerId === this.players[playerIndex].id) {
        this.$store.commit("session/claimSeat", -1);
      } else {
        this.$store.commit("session/claimSeat", playerIndex);
      }
    },
    openReminderModal(playerIndex) {
      this.selectedPlayer = playerIndex;
      this.$store.commit("toggleModal", "reminder");
    },
    openRoleModal(playerIndex) {
      const player = this.players[playerIndex];
      if (this.session.isSpectator && player && player.role.team === "traveler")
        return;
      this.selectedPlayer = playerIndex;
      this.$store.commit("toggleModal", "role");
    },
    async removePlayer(playerIndex) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (
        await askConfirm(`Remove ${this.players[playerIndex].name}?`, {
          confirm: "Remove",
          danger: true,
        })
      ) {
        const { nomination } = this.session;
        if (nomination) {
          if (nomination.includes(playerIndex)) {
            // abort vote if removed player is either nominator or nominee
            this.$store.commit("session/nomination");
          } else if (
            nomination[0] > playerIndex ||
            nomination[1] > playerIndex
          ) {
            // update nomination array if removed player has lower index
            this.$store.commit("session/setNomination", [
              nomination[0] > playerIndex ? nomination[0] - 1 : nomination[0],
              nomination[1] > playerIndex ? nomination[1] - 1 : nomination[1],
            ]);
          }
        }
        this.$store.commit("players/remove", playerIndex);
      }
    },
    swapPlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        this.swap = from;
      } else {
        if (this.session.nomination) {
          // update nomination if one of the involved players is swapped
          const swapTo = this.players.indexOf(to);
          const updatedNomination = this.session.nomination.map((nom) => {
            if (nom === this.swap) return swapTo;
            if (nom === swapTo) return this.swap;
            return nom;
          });
          if (
            this.session.nomination[0] !== updatedNomination[0] ||
            this.session.nomination[1] !== updatedNomination[1]
          ) {
            this.$store.commit("session/setNomination", updatedNomination);
          }
        }
        this.$store.commit("players/swap", [
          this.swap,
          this.players.indexOf(to),
        ]);
        this.cancel();
      }
    },
    movePlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        this.move = from;
      } else {
        if (this.session.nomination) {
          // update nomination if it is affected by the move
          const moveTo = this.players.indexOf(to);
          const updatedNomination = this.session.nomination.map((nom) => {
            if (nom === this.move) return moveTo;
            if (nom > this.move && nom <= moveTo) return nom - 1;
            if (nom < this.move && nom >= moveTo) return nom + 1;
            return nom;
          });
          if (
            this.session.nomination[0] !== updatedNomination[0] ||
            this.session.nomination[1] !== updatedNomination[1]
          ) {
            this.$store.commit("session/setNomination", updatedNomination);
          }
        }
        this.$store.commit("players/move", [
          this.move,
          this.players.indexOf(to),
        ]);
        this.cancel();
      }
    },
    nominatePlayer(from, to) {
      if (this.session.isSpectator || this.session.lockedVote) return;
      if (to === undefined) {
        this.cancel();
        if (from !== this.nominate) {
          this.nominate = from;
        }
      } else {
        const nomination = [this.nominate, this.players.indexOf(to)];
        this.$store.commit("session/nomination", { nomination });
        this.cancel();
      }
    },
    cancel() {
      this.move = -1;
      this.swap = -1;
      this.nominate = -1;
    },
  },
};
</script>

<style lang="scss">
@use "../vars.scss" as *;

#townsquare {
  pointer-events: none;
  width: 100%;
  height: 100%;
  container-type: size;
}

.board {
  position: absolute;
  inset: 0;
  isolation: isolate;
}

.circle {
  position: absolute;
  inset: 0;
  padding: 0;
  list-style: none;
  margin: 0;

  > li {
    position: absolute;
    pointer-events: none;
    z-index: var(--layer);
    transition:
      left 250ms ease-out,
      top 250ms ease-out,
      width 250ms ease-out;

    &:hover {
      z-index: 25;
    }

    > .player {
      pointer-events: all;
    }

    .life,
    .token,
    .shroud,
    .night-order,
    .seat {
      animation-delay: calc(var(--seat) * 50ms);
      transition-delay: calc(var(--seat) * 50ms);
    }

    .tight > & .caret {
      display: none;
    }

    &.tip-left .ability {
      right: 120%;
      left: auto;
      &:before {
        border-right-color: transparent;
        border-left-color: black;
        right: auto;
        left: 100%;
      }
    }
  }
}

/***** Demon bluffs / Fabled *******/
#townsquare > .bluffs,
#townsquare > .fabled {
  pointer-events: auto;
  position: absolute;
  &.bluffs {
    bottom: 10px;
  }
  &.fabled {
    top: 10px;
  }
  left: 10px;
  background: rgba(0, 0, 0, 0.5);
  border-radius: 10px;
  border: 3px solid black;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
  transform-origin: bottom left;
  transform: scale(1);
  opacity: 1;
  transition: all 200ms ease-in-out;
  z-index: 50;

  > svg {
    position: absolute;
    top: 10px;
    right: 10px;
    cursor: pointer;
    &:hover {
      color: red;
    }
  }
  h3 {
    margin: 5px 1vh 0;
    display: flex;
    align-items: center;
    align-content: center;
    justify-content: center;
    span {
      flex-grow: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .fold-button {
      flex: none;
      width: 26px;
      height: 26px;
      margin-left: 1vh;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.55em;
      color: white;
      cursor: pointer;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.15);
      background: rgba(255, 255, 255, 0.08);
      transition: background 150ms;
      &:hover {
        background: rgba(255, 255, 255, 0.2);
      }
      .unfold {
        display: none;
      }
    }
  }
  ul {
    display: flex;
    align-items: center;
    justify-content: center;
    li {
      width: 14cqmin;
      height: 14cqmin;
      margin: 0 0.5%;
      display: inline-block;
      transition: all 250ms;
    }
  }
  &.closed {
    .fold-button .fold {
      display: none;
    }
    .fold-button .unfold {
      display: block;
    }
    ul li {
      width: 0;
      height: 0;
      .night-order {
        opacity: 0;
      }
      .token {
        border-width: 0;
      }
    }
  }
}

#townsquare.public > .bluffs {
  opacity: 0;
  transform: scale(0.1);
}

.fabled ul li .token:before {
  content: " ";
  opacity: 0;
  transition: opacity 250ms;
  background-image: url("../assets/icons/x.png");
  z-index: 2;
}

/**** Night reminders ****/
.night-order {
  position: absolute;
  width: 100%;
  cursor: pointer;
  opacity: 1;
  transition: opacity 200ms;
  display: flex;
  top: 0;
  align-items: center;
  pointer-events: none;

  &:after {
    content: " ";
    display: block;
    padding-top: 100%;
  }

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }

  &:hover ~ .token .ability {
    opacity: 0;
  }

  span {
    display: flex;
    position: absolute;
    padding: 5px 10px 5px 30px;
    width: 350px;
    z-index: 25;
    font-size: 70%;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 10px;
    border: 3px solid black;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
    text-align: left;
    align-items: center;
    opacity: 0;
    transition: opacity 200ms ease-in-out;

    &:before {
      transform: rotate(-90deg);
      transform-origin: center top;
      left: -98px;
      top: 50%;
      font-size: 100%;
      position: absolute;
      font-weight: bold;
      text-align: center;
      width: 200px;
    }

    &:after {
      content: " ";
      border: 10px solid transparent;
      width: 0;
      height: 0;
      position: absolute;
    }
  }

  &.first span {
    right: 120%;
    background: linear-gradient(
      to right,
      $townsfolk 0%,
      rgba(0, 0, 0, 0.5) 20%
    );
    &:before {
      content: "First Night";
    }
    &:after {
      border-left-color: $townsfolk;
      margin-left: 3px;
      left: 100%;
    }
  }

  &.other span {
    left: 120%;
    background: linear-gradient(to right, $demon 0%, rgba(0, 0, 0, 0.5) 20%);
    &:before {
      content: "Other Nights";
    }
    &:after {
      right: 100%;
      margin-right: 3px;
      border-right-color: $demon;
    }
  }

  em {
    font-style: normal;
    position: absolute;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    border: 3px solid black;
    filter: drop-shadow(0 0 6px rgba(0, 0, 0, 0.5));
    font-weight: bold;
    opacity: 1;
    pointer-events: all;
    transition: opacity 200ms;
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 3;
  }

  &.first em {
    left: -10%;
    background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, $townsfolk 100%);
  }

  &.other em {
    right: -10%;
    background: linear-gradient(180deg, rgba(0, 0, 0, 1) 0%, $demon 100%);
  }

  em:hover + span {
    opacity: 1;
  }

  // adjustment for fabled
  .fabled &.first {
    span {
      right: auto;
      left: 40px;
      &:after {
        left: auto;
        right: 100%;
        margin-left: 0;
        margin-right: 3px;
        border-left-color: transparent;
        border-right-color: $townsfolk;
      }
    }
  }
}

#townsquare:not(.spectator) .fabled ul li:hover .token:before {
  opacity: 1;
}
</style>
