<template>
  <ul class="info">
    <li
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
    <li v-if="players.length - teams.traveler < 5">Please add more players!</li>
    <li>
      <span v-if="!edition.isOfficial" class="meta">
        {{ edition.name }}
        {{ edition.author ? "by " + edition.author : "" }}
      </span>
      <span v-for="count in general" :key="count.id" v-bind="hover(count)">
        {{ count.value }}
        <font-awesome-icon :class="count.id" :icon="count.icon" />
      </span>
    </li>
    <li v-if="players.length - teams.traveler >= 5">
      <span v-for="count in setup" :key="count.id" v-bind="hover(count)">
        {{ count.value }}
        <font-awesome-icon :class="count.id" :icon="count.icon" />
      </span>
      <span v-if="grimoire.isNight">
        Night phase
        <font-awesome-icon :icon="['fas', 'cloud-moon']" />
      </span>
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
          <strong>{{ hint.title }}</strong>
          <p>{{ hint.text }}</p>
        </div>
      </Transition>
    </Teleport>
  </ul>
</template>

<script>
import gameJSON from "./../game";
import { mapState } from "vuex";

export default {
  data() {
    return { hint: null };
  },
  computed: {
    general() {
      return [
        {
          id: "players",
          icon: "users",
          value: this.players.length,
          title: "Players",
          text: "Everyone in the game, living and dead.",
        },
        {
          id: "alive",
          icon: "heartbeat",
          value: this.teams.alive,
          title: "Alive",
          text: "Players who are still living.",
        },
        {
          id: "votes",
          icon: "vote-yea",
          value: this.teams.votes,
          title: "Votes available",
          text: "One for each living player, plus every dead player who still has their last vote.",
        },
      ];
    },
    setup() {
      const { teams } = this;
      const usual = `The usual number for ${
        this.players.length - teams.traveler
      } players, though some characters change it.`;
      const count = (id, title, text) => ({
        id,
        title,
        text,
        value: teams[id],
        icon: id === "townsfolk" || teams[id] > 1 ? "user-friends" : "user",
      });
      return [
        count("townsfolk", "Townsfolk", `Good team. ${usual}`),
        count("outsider", "Outsiders", `Good team. ${usual}`),
        count("minion", "Minions", `Evil team. ${usual}`),
        count("demon", "Demon", `Evil team. ${usual}`),
        ...(teams.traveler
          ? [
              count(
                "traveler",
                "Travelers",
                "Players who join late or leave early. Good or evil.",
              ),
            ]
          : []),
      ];
    },
    teams: function () {
      const { players } = this.$store.state.players;
      const nonTravelers = this.$store.getters["players/nonTravelers"];
      const alive = players.filter((player) => player.isDead !== true).length;
      return {
        ...gameJSON[nonTravelers - 5],
        traveler: players.length - nonTravelers,
        alive,
        votes:
          alive +
          players.filter(
            (player) => player.isDead === true && player.isVoteless !== true,
          ).length,
      };
    },
    ...mapState(["edition", "grimoire"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    hover(count) {
      const show = (event) => this.showHint(count, event.currentTarget);
      return {
        class: "count",
        tabindex: 0,
        "aria-label": `${count.value} ${count.title}. ${count.text}`,
        onMouseenter: show,
        onFocus: show,
        onMouseleave: this.hideHint,
        onBlur: this.hideHint,
      };
    },
    showHint({ id, title, text }, target) {
      const box = target.getBoundingClientRect();
      const half = 125;
      const x = box.left + box.width / 2;
      this.hint = {
        id,
        title,
        text,
        x: Math.min(Math.max(x, half + 8), window.innerWidth - half - 8),
        y: box.bottom + 8,
      };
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
  background: url("../assets/demon-head.png") center center no-repeat;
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
    .traveler {
      color: $traveler;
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
  width: 250px;
  padding: 10px 14px 12px;
  transform: translateX(-50%);
  text-align: center;
  pointer-events: none;
  strong {
    font-family: PiratesBay, sans-serif;
    font-weight: normal;
    font-size: 1.25em;
  }
  p {
    margin: 4px 0 0;
    font-size: 0.85em;
    line-height: 1.35;
    color: rgba(255, 255, 255, 0.85);
  }
  &.players strong {
    color: #00f700;
  }
  &.alive strong {
    color: #ff4a50;
  }
  &.townsfolk strong {
    color: #6c9bff;
  }
  &.outsider strong {
    color: $outsider;
  }
  &.minion strong {
    color: $minion;
  }
  &.demon strong {
    color: #ff4a50;
  }
  &.traveler strong {
    color: $traveler;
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
