<template>
  <ul ref="info" class="info" :style="centreStyle">
    <li
      ref="logo"
      class="edition"
      :class="['edition-' + edition.id]"
      :style="{
        backgroundImage: `url(${
          edition.logo && grimoire.isImageOptIn
            ? edition.logo
            : $editionUrl(edition.id)
        })`,
      }"
    ></li>
    <li v-if="!session.isSpectator && players.length - teams.traveller < 5">
      Please add more players!
    </li>
    <li>
      <span v-if="!edition.isOfficial && !edition.hideTitle" class="meta">
        {{ edition.name }}
        {{ edition.author ? "by " + edition.author : "" }}
      </span>
      <span v-for="count in general" :key="count.id" v-bind="hover(count)">
        {{ count.value }}
        <font-awesome-icon :class="count.id" :icon="count.icon" />
      </span>
    </li>
    <li v-if="players.length - teams.traveller >= 5" ref="setup" class="setup">
      <span v-for="count in setup" :key="count.id" v-bind="hover(count)">
        {{ count.value }}
        <font-awesome-icon :class="count.id" :icon="count.icon" />
      </span>
      <span v-if="grimoire.isNight">
        Night phase
        <font-awesome-icon :icon="['fas', 'cloud-moon']" />
      </span>
    </li>
    <li
      v-if="actions.length"
      ref="actions"
      class="actions"
      :class="{ icons: isTight, asking: isSeatless }"
      :style="{ maxWidth: `${room}px`, '--fit': `${buttonText}px` }"
    >
      <p v-if="isSeatless">Please take a seat!</p>
      <button
        v-for="action in actions"
        :key="action.id"
        class="btn"
        :class="action.kind"
        :data-action="action.id"
        :title="action.label"
        :aria-label="action.label"
        @click="$emit('action', action.id)"
      >
        <font-awesome-icon :icon="action.icon" /><span>{{ action.label }}</span>
      </button>
    </li>
    <Teleport to="#app" defer>
      <Transition name="hint">
        <div
          v-if="hint"
          id="count-hint"
          class="hint panel"
          :class="hint.id"
          :style="{ left: `${hint.x}px`, top: `${hint.y}px` }"
          role="tooltip"
        >
          {{ hint.title }}
        </div>
      </Transition>
    </Teleport>
    <CountsPanel v-if="!session.isSpectator" :anchor="anchor" />
  </ul>
</template>

<script>
import { canSpectate } from "../spectators.js";
import CountsPanel from "./CountsPanel.vue";
import { countLabel, countsOf } from "../counts.js";
import { mapState } from "vuex";
import { isShort, offCentre, roomBelow, roomBeside, town } from "../layout.js";
import { ui } from "../ui.js";
import { handOut } from "../characters.js";

export default {
  components: { CountsPanel },
  emits: ["action"],
  data() {
    return { hint: null, anchor: null, bottom: 0, right: 0 };
  },
  computed: {
    centreStyle: () => offCentre(),
    room() {
      const { layout } = town;
      if (!layout) return 300;
      return Math.min(
        420,
        isShort(layout)
          ? roomBeside(layout, this.right)
          : roomBelow(layout, this.bottom),
      );
    },
    isTight() {
      const { width, height } = town;
      const count = this.actions.length;
      return width <= 600 || isShort({ height }) || this.room < 130 * count;
    },
    buttonText() {
      const count = this.actions.length || 1;
      return Math.max(11, (this.room - 40 * count) / (8.4 * count));
    },
    general() {
      const { teams } = this;
      return [
        {
          id: "players",
          icon: "users",
          value: this.players.length,
          title: "Players",
        },
        { id: "alive", icon: "heartbeat", value: teams.alive, title: "Alive" },
        {
          id: "votes",
          icon: "vote-yea",
          value: teams.votes,
          title: "Votes available",
        },
      ];
    },
    setup() {
      const { teams } = this;
      return [
        ["townsfolk", "Townsfolk"],
        ["outsider", "Outsiders"],
        ["minion", "Minions"],
        ["demon", "Demon"],
        ["traveller", "Travellers"],
      ]
        .filter(([id]) => id !== "traveller" || teams.traveller)
        .map(([id, title]) => ({
          id,
          title,
          value: teams[id],
          icon: teams[id] === "1" ? "user" : "user-friends",
          canChange: id !== "traveller" && !this.session.isSpectator,
        }));
    },
    teams: function () {
      const { players } = this.$store.state.players;
      const nonTravellers = this.$store.getters["players/nonTravellers"];
      const alive = players.filter((player) => player.isDead !== true).length;
      const counts = countsOf(nonTravellers, this.session.counts);
      return {
        ...Object.fromEntries(
          Object.entries(counts).map(([team, range]) => [
            team,
            countLabel(range),
          ]),
        ),
        traveller: players.length - nonTravellers,
        alive,
        votes:
          alive +
          players.filter(
            (player) => player.isDead === true && player.isVoteless !== true,
          ).length,
      };
    },
    ownSeat() {
      const { playerId } = this.session;
      return this.players.find(({ id }) => id && id === playerId);
    },
    isSeatless() {
      const { sessionId, isSpectator, isWatching, isHostHere } = this.session;
      return (
        !!sessionId &&
        isSpectator &&
        !isWatching &&
        isHostHere &&
        !this.ownSeat &&
        this.players.some(({ id }) => !id)
      );
    },
    playerActions() {
      const own = this.ownSeat;
      const { sessionId, isWatching } = this.session;
      const spectate = {
        id: "spectate",
        label: "Join as a spectator",
        icon: "binoculars",
        kind: "",
      };
      if (!sessionId) {
        return [
          {
            id: "join",
            label: "Join the game",
            icon: "right-to-bracket",
            kind: "primary",
          },
          spectate,
        ];
      }
      if (isWatching) return [];
      if (!own) return canSpectate(this.session) ? [spectate] : [];
      return [
        {
          id: "hand",
          label: own.handRaised ? "Lower your hand" : "Raise your hand",
          icon: "hand",
          kind: own.handRaised ? "danger" : "",
        },
      ];
    },
    actions() {
      const { isSpectator, sessionId, phase } = this.session;
      const { players } = this;
      if (isSpectator) return this.playerActions;
      if (phase) return [];
      const inTown = players.filter(({ role }) => role.team !== "traveller");
      if (inTown.length < 5) {
        return [
          {
            id: "players",
            label: "Add players",
            icon: "user-plus",
            kind: "primary",
          },
        ];
      }
      if (!inTown.some(({ role }) => role.id)) {
        return [
          { id: "script", label: "Choose the script", icon: "book" },
          {
            id: "choose",
            label: "Assign characters",
            icon: "dice",
            kind: "primary",
          },
        ];
      }
      const canSend = !!sessionId && players.some(({ id }) => id);
      const isSent = ui.sent === handOut(players);
      return [
        {
          id: "send",
          label: "Send characters",
          icon: canSend && isSent ? "check" : "paper-plane",
          kind: canSend && !isSent ? "primary" : "",
        },
        {
          id: "sleep",
          label: "Go to sleep",
          icon: "moon",
          kind: canSend && !isSent ? "" : "primary",
        },
      ];
    },
    ...mapState(["edition", "grimoire", "session"]),
    ...mapState("players", ["players"]),
  },
  watch: {
    centreStyle: { flush: "post", handler: "measure" },
    actions: { flush: "post", handler: "observe" },
  },
  mounted() {
    this.observer = new ResizeObserver(this.measure);
    this.observe();
    window.addEventListener("resize", this.measure);
  },
  beforeUnmount() {
    this.observer.disconnect();
    window.removeEventListener("resize", this.measure);
    town.infoBox = null;
  },
  methods: {
    parts() {
      const { info, logo, actions } = this.$refs;
      return [info, logo, actions].filter(Boolean);
    },
    observe() {
      this.observer.disconnect();
      this.parts().forEach((part) => this.observer.observe(part));
      this.measure();
    },
    measure() {
      const { info } = this.$refs;
      if (!info || !town.layout) return;
      const { centre } = town.layout;
      const from = info.getBoundingClientRect();
      const x = centre.x - from.width / 2 - from.left;
      const y = centre.y - from.height / 2 - from.top;
      const boxes = this.parts().map((part) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        return {
          left: left + x,
          top: top + y,
          right: right + x,
          bottom: bottom + y,
        };
      });
      this.bottom = boxes[0].bottom - 10;
      this.right = boxes[0].right + 1;
      town.infoBox = {
        left: Math.min(...boxes.map(({ left }) => left)),
        top: Math.min(...boxes.map(({ top }) => top)),
        right: Math.max(...boxes.map(({ right }) => right)),
        bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
      };
    },
    hover(count) {
      const show = (event) => this.showHint(count, event.currentTarget);
      return {
        class: ["count", { change: count.canChange }],
        tabindex: 0,
        role: count.canChange ? "button" : null,
        "aria-label": `${count.value} ${count.title}`,
        onMouseenter: show,
        onFocus: show,
        onMouseleave: this.hideHint,
        onBlur: this.hideHint,
        ...(count.canChange && {
          onClick: this.changeCounts,
          onKeydown: ({ key }) => key === "Enter" && this.changeCounts(),
        }),
      };
    },
    showHint({ id, title }, target) {
      const box = target.getBoundingClientRect();
      const half = 80;
      const x = box.left + box.width / 2;
      this.hint = {
        id,
        title,
        x: Math.min(Math.max(x, half + 8), window.innerWidth - half - 8),
        y: box.top - 8,
      };
    },
    changeCounts() {
      const { bottom } = this.$refs.setup.getBoundingClientRect();
      this.anchor = { x: town.layout.centre.x, y: bottom + 8 };
      this.hideHint();
      ui.countsPanel = !ui.countsPanel;
    },
    hideHint() {
      this.hint = null;
    },
  },
};
</script>

<style lang="scss" scoped>
@use "../vars.scss" as *;

.info {
  position: absolute;
  display: flex;
  width: clamp(180px, 20vw, 40vmin);
  height: 20%;
  padding: 50px 0 0;
  align-items: center;
  align-content: center;
  justify-content: center;
  flex-wrap: wrap;
  background: url("../assets/demon-head.webp") center center no-repeat;
  background-size: auto 100%;

  li {
    font-weight: bold;
    width: 100%;
    filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.7));
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    text-shadow:
      0 2px 1px black,
      0 -2px 1px black,
      2px 0 1px black,
      -2px 0 1px black;

    span {
      white-space: nowrap;
    }

    .count {
      cursor: help;
      outline: none;
      pointer-events: auto;
      transition: transform 120ms;
      &:hover,
      &:focus-visible {
        transform: scale(1.12);
      }
      &.change {
        cursor: pointer;
      }
    }

    .meta {
      text-align: center;
      flex-basis: 100%;
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
    }

    svg {
      margin-right: 10px;
    }
    &.setup {
      @media (min-height: 500px) {
        flex-wrap: nowrap;
      }
      svg {
        margin-right: 6px;
      }
    }

    .players {
      color: #00f700;
    }
    .alive {
      color: #ff4a50;
    }
    .votes {
      color: #fff;
    }
    .townsfolk {
      color: $townsfolk;
    }
    .outsider {
      color: $outsider;
    }
    .minion {
      color: $minion;
    }
    .demon {
      color: $demon;
    }
    .traveller {
      color: $traveller;
    }
  }

  li.actions {
    position: absolute;
    top: calc(100% - 10px);
    left: 50%;
    width: max-content;
    transform: translateX(-50%);
    flex-wrap: nowrap;
    gap: 6px;
    pointer-events: auto;
    filter: none;
    &.asking {
      flex-direction: column;
      align-items: center;
    }
    p {
      margin: 0;
      text-align: center;
    }
    .btn {
      font-weight: normal;
      text-shadow: none;
      flex: none;
      font-size: min(0.82em, var(--fit));
      line-height: 1.2;
      padding: 7px 14px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
      &:not(.primary) {
        background: rgba(14, 14, 20, 0.88);
        border-color: transparent;
      }
      svg {
        margin: 0;
      }
    }
  }

  @media (max-height: 499.98px) {
    li.actions {
      top: 50%;
      left: calc(100% + 1px);
      transform: translateY(-50%);
    }
  }

  li.actions.icons {
    gap: 10px;
    .btn {
      width: 46px;
      height: 46px;
      padding: 0;
      font-size: 1.15rem;
      border-radius: 50%;
      span {
        display: none;
      }
    }
  }

  li.edition {
    width: 220px;
    height: 200px;
    max-width: 100%;
    max-height: 100%;
    background-position: 0 center;
    background-repeat: no-repeat;
    background-size: 100% auto;
    position: absolute;
    top: -25%;
  }
}

.hint {
  position: fixed;
  z-index: 80;
  padding: 5px 14px 6px;
  transform: translate(-50%, -100%);
  white-space: nowrap;
  pointer-events: none;
  font-family: PiratesBay, sans-serif;
  letter-spacing: 1px;
  &.players {
    color: #00f700;
  }
  &.alive,
  &.demon {
    color: #ff4a50;
  }
  &.townsfolk {
    color: #6c9bff;
  }
  &.outsider {
    color: $outsider;
  }
  &.minion {
    color: $minion;
  }
  &.traveller {
    color: $traveller;
  }
}

.hint-enter-active,
.hint-leave-active {
  transition: opacity 120ms ease;
}
.hint-enter-from,
.hint-leave-to {
  opacity: 0;
}
</style>
