<template>
  <Modal
    v-if="modals.role && availableRoles.length"
    class="chooser"
    :class="{ packed: size === '56px' }"
    :style="{ '--size': size }"
    @close="close"
  >
    <h3>Choose a new character for {{ target }}</h3>
    <SearchField v-model="query" @pick="pick" />
    <nav v-if="hasTravellers" class="folder-tabs above">
      <button
        v-for="item in ['Characters', 'Travellers']"
        :key="item"
        :class="{ active: tab === item }"
        @click="tab = item"
      >
        {{ item }}
      </button>
    </nav>
    <div class="sheet" :class="{ tabbed: hasTravellers }">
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
import SearchField from "../SearchField.vue";
import Token from "../Token.vue";
import { fitTokens } from "../../layout.js";
import { matches } from "../../search.js";
import { seatName } from "../../seats.js";

export default {
  components: { SearchField, Token, Modal },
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
          (role) => role.team !== "traveller" && !(isBluff && isTaken(role)),
        ),
        {},
      ];
    },
    travellers() {
      const own = [...this.roles.values()].filter(
        ({ team }) => team === "traveller",
      );
      return [own, [...this.otherTravellers.values()]].filter(
        ({ length }) => length,
      );
    },
    hasTravellers() {
      return (
        this.playerIndex >= 0 &&
        !this.session.isSpectator &&
        this.travellers.length > 0
      );
    },
    all() {
      return this.hasTravellers && this.tab === "Travellers"
        ? this.travellers
        : [this.availableRoles];
    },
    size() {
      const counts = this.all.map(({ length }) => length);
      return fitTokens(counts, { chrome: 190, share: 0.15, margin: 18 });
    },
    groups() {
      if (!this.query) return this.all;
      return this.all
        .map((group) => group.filter(({ name }) => matches(name, this.query)))
        .filter(({ length }) => length);
    },
    ...mapState(["modals", "roles", "session"]),
    ...mapState("players", ["players"]),
    ...mapState(["otherTravellers"]),
  },
  data() {
    return {
      tab: "Characters",
      query: "",
    };
  },
  watch: {
    "modals.role"() {
      this.tab = "Characters";
      this.query = "";
    },
  },
  methods: {
    setRole(role) {
      if (this.playerIndex < 0) {
        // assign to bluff slot (index < 0)
        this.$store.commit("setBluff", {
          index: this.playerIndex * -1 - 1,
          role,
        });
      } else {
        if (this.session.isSpectator && role.team === "traveller") return;
        // assign to player
        const player = this.$store.state.players.players[this.playerIndex];
        this.$store.commit("players/update", {
          player,
          property: "role",
          value: role,
        });
      }
      this.close();
    },
    pick() {
      const found = this.query ? this.groups.flat() : [];
      if (found.length === 1) this.setRole(found[0]);
    },
    close() {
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
  width: var(--size);
  margin: 9px;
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
  &.traveller {
    box-shadow:
      0 0 10px $traveller,
      0 0 10px $traveller;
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
