<template>
  <Modal v-if="modals.role && availableRoles.length" @close="close">
    <h3>Choose a new character for {{ target }}</h3>
    <nav v-if="hasTravelers" class="folder-tabs above">
      <button
        v-for="item in ['Characters', 'Travelers']"
        :key="item"
        :class="{ active: tab === item }"
        @click="tab = item"
      >
        {{ item }}
      </button>
    </nav>
    <div class="sheet" :class="{ tabbed: hasTravelers }">
      <ul
        v-for="(group, index) in groups"
        :key="tab + index"
        class="tokens"
        :data-group="index"
      >
        <li
          v-for="role in group"
          :key="role.id"
          :class="[role.team]"
          @click="setRole(role)"
        >
          <Token :role="role" />
        </li>
      </ul>
    </div>
  </Modal>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import Modal from "./Modal.vue";
import Token from "../Token.vue";
import { seatName } from "../../seats.js";

export default {
  components: { Token, Modal },
  props: { playerIndex: { type: [Number, String], default: undefined } },
  computed: {
    target() {
      const player = this.players[this.playerIndex];
      return player ? seatName(player, this.playerIndex) : "bluffing";
    },
    availableRoles() {
      const isBluff = this.playerIndex < 0;
      const isTaken = ({ id }) =>
        this.players.some((player) => player.role.id === id);
      return [
        ...[...this.roles.values()].filter(
          (role) => role.team !== "traveler" && !(isBluff && isTaken(role)),
        ),
        {},
      ];
    },
    travelers() {
      const own = [...this.roles.values()].filter(
        ({ team }) => team === "traveler",
      );
      return [own, [...this.otherTravelers.values()]].filter(
        ({ length }) => length,
      );
    },
    hasTravelers() {
      return (
        this.playerIndex >= 0 &&
        !this.session.isSpectator &&
        this.travelers.length > 0
      );
    },
    groups() {
      return this.hasTravelers && this.tab === "Travelers"
        ? this.travelers
        : [this.availableRoles];
    },
    ...mapState(["modals", "roles", "session"]),
    ...mapState("players", ["players"]),
    ...mapState(["otherTravelers"]),
  },
  data() {
    return {
      tab: "Characters",
    };
  },
  methods: {
    setRole(role) {
      if (this.playerIndex < 0) {
        // assign to bluff slot (index < 0)
        this.$store.commit("players/setBluff", {
          index: this.playerIndex * -1 - 1,
          role,
        });
      } else {
        if (this.session.isSpectator && role.team === "traveler") return;
        // assign to player
        const player = this.$store.state.players.players[this.playerIndex];
        this.$store.commit("players/update", {
          player,
          property: "role",
          value: role,
        });
      }
      this.tab = "Characters";
      this.$store.commit("toggleModal", "role");
    },
    close() {
      this.tab = "Characters";
      this.toggleModal("role");
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
@use "../../vars.scss" as *;

ul.tokens li {
  border-radius: 50%;
  width: 6vw;
  margin: 1%;
  transition: transform 500ms ease;

  &.townsfolk {
    box-shadow:
      0 0 10px $townsfolk,
      0 0 10px #004cff;
  }
  &.outsider {
    box-shadow:
      0 0 10px $outsider,
      0 0 10px $outsider;
  }
  &.minion {
    box-shadow:
      0 0 10px $minion,
      0 0 10px $minion;
  }
  &.demon {
    box-shadow:
      0 0 10px $demon,
      0 0 10px $demon;
  }
  &.traveler {
    box-shadow:
      0 0 10px $traveler,
      0 0 10px $traveler;
  }
  &:hover {
    transform: scale(1.2);
    z-index: 10;
  }
}

.folder-tabs {
  --sheet: #1b1b23;
  --edge: rgba(255, 255, 255, 0.2);
  padding: 8px 0 0 12px;
}

.sheet.tabbed {
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 10px;
  background: #1b1b23;
}

ul.tokens + ul.tokens {
  margin: 0 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
}

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  ul.tokens li {
    width: 72px;
    margin: 4px 5px 8px;
  }
}
</style>
