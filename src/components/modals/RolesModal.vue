<template>
  <Modal
    v-if="modals.roles && nonTravellers >= 5"
    class="roles"
    :class="{ packed: size === '56px' }"
    :style="{ '--size': size }"
    @close="toggleModal('roles')"
  >
    <h3>Select the characters for {{ nonTravellers }} players:</h3>
    <ul v-for="(teamRoles, team) in roleSelection" :key="team" class="tokens">
      <li class="count" :class="[team]">
        {{ teamRoles.reduce((a, { selected }) => a + selected, 0) }} /
        {{ countLabel(counts[team]) }}
      </li>
      <li
        v-for="role in teamRoles"
        :key="role.id"
        :class="[role.team, role.selected ? 'selected' : '']"
        @click="role.selected = role.selected ? 0 : 1"
      >
        <Token :role="role" />
        <font-awesome-icon v-if="role.setup" icon="exclamation-triangle" />
        <div v-if="allowMultiple" class="buttons">
          <font-awesome-icon
            icon="minus-circle"
            @click.stop="role.selected--"
          />
          <span>{{ role.selected > 1 ? "x" + role.selected : "" }}</span>
          <font-awesome-icon icon="plus-circle" @click.stop="role.selected++" />
        </div>
      </li>
    </ul>
    <div v-if="hasSelectedSetupRoles" class="warning">
      <font-awesome-icon icon="exclamation-triangle" />
      <span>
        Warning: there are characters selected that modify the game setup! The
        randomizer does not account for these characters.
      </span>
    </div>
    <label class="multiple" :class="{ checked: allowMultiple }">
      <font-awesome-icon :icon="allowMultiple ? 'check-square' : 'square'" />
      <input v-model="allowMultiple" type="checkbox" name="allow-multiple" />
      Allow duplicate characters
    </label>
    <div class="button-group">
      <div
        class="button"
        :class="{
          disabled: selectedRoles > nonTravellers || !selectedRoles,
        }"
        @click="assignRoles"
      >
        <font-awesome-icon icon="people-arrows" />
        Assign {{ selectedRoles }} characters randomly
      </div>
      <div class="button" @click="selectRandomRoles">
        <font-awesome-icon icon="random" />
        Shuffle characters
      </div>
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal.vue";
import {
  countLabel,
  countsOf,
  likelyCount,
  TEAMS,
  usualCounts,
} from "../../counts.js";
import { fitTokens } from "../../layout.js";
import Token from "./../Token.vue";
import { mapGetters, mapMutations, mapState } from "vuex";

const randomElement = (arr) => arr[Math.floor(Math.random() * arr.length)];

export default {
  components: {
    Token,
    Modal,
  },
  data: function () {
    return {
      roleSelection: {},
      allowMultiple: false,
    };
  },
  computed: {
    size() {
      const counts = Object.values(this.roleSelection).map(
        ({ length }) => length,
      );
      return fitTokens(counts, {
        chrome: 190,
        share: 0.13,
        margin: 10,
        side: 130,
      });
    },
    counts() {
      return countsOf(this.nonTravellers, this.session.counts);
    },
    selectedRoles: function () {
      return Object.values(this.roleSelection)
        .map((roles) => roles.reduce((a, { selected }) => a + selected, 0))
        .reduce((a, b) => a + b, 0);
    },
    hasSelectedSetupRoles: function () {
      return Object.values(this.roleSelection).some((roles) =>
        roles.some((role) => role.selected && role.setup),
      );
    },
    ...mapState(["roles", "modals", "session"]),
    ...mapState("players", ["players"]),
    ...mapGetters({ nonTravellers: "players/nonTravellers" }),
  },
  methods: {
    countLabel,
    selectRandomRoles() {
      this.roleSelection = {};
      this.roles.forEach((role) => {
        if (!this.roleSelection[role.team]) {
          this.roleSelection[role.team] = [];
        }
        this.roleSelection[role.team].push(role);
        role.selected = 0;
      });
      delete this.roleSelection["traveller"];
      const usual = usualCounts(this.nonTravellers);
      TEAMS.forEach((team) => {
        const count = likelyCount(this.counts[team], usual[team]);
        for (let x = 0; x < count; x++) {
          if (this.roleSelection[team]) {
            const available = this.roleSelection[team].filter(
              (role) => !role.selected,
            );
            if (available.length) {
              randomElement(available).selected = 1;
            }
          }
        }
      });
    },
    assignRoles() {
      if (this.selectedRoles <= this.nonTravellers && this.selectedRoles) {
        // generate list of selected roles and randomize it
        const roles = Object.values(this.roleSelection)
          .map((roles) =>
            roles
              // duplicate roles selected more than once and filter unselected
              .reduce((a, r) => [...a, ...Array(r.selected).fill(r)], []),
          )
          // flatten into a single array
          .reduce((a, b) => [...a, ...b], [])
          .map((a) => [Math.random(), a])
          .sort((a, b) => a[0] - b[0])
          .map((a) => a[1]);
        this.players.forEach((player) => {
          if (player.role.team !== "traveller" && roles.length) {
            const value = roles.pop();
            this.$store.commit("players/update", {
              player,
              property: "role",
              value,
            });
            this.$store.commit("players/update", {
              player,
              property: "alignment",
              value: "",
            });
          }
        });
        this.$store.commit("toggleModal", "roles");
      }
    },
    ...mapMutations(["toggleModal"]),
  },
  watch: {
    roles() {
      this.selectRandomRoles();
    },
    counts() {
      this.selectRandomRoles();
    },
  },
  mounted: function () {
    if (!Object.keys(this.roleSelection).length) {
      this.selectRandomRoles();
    }
  },
};
</script>

<style lang="scss" scoped>
@use "../../vars.scss" as *;

ul.tokens {
  padding-left: max(5%, 52px);
  li {
    border-radius: 50%;
    width: var(--size);
    margin: 5px;
    opacity: 0.5;
    transition: all 250ms;
    &.selected {
      opacity: 1;
      .buttons {
        display: flex;
      }
      .fa-triangle-exclamation {
        display: block;
      }
    }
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
    .fa-triangle-exclamation {
      position: absolute;
      color: red;
      filter: drop-shadow(0 0 3px black) drop-shadow(0 0 3px black);
      top: 5px;
      right: -5px;
      font-size: 150%;
      display: none;
    }
    .buttons {
      display: none;
      position: absolute;
      top: 95%;
      text-align: center;
      width: 100%;
      z-index: 30;
      font-weight: bold;
      filter: drop-shadow(0 0 5px rgba(0, 0, 0, 1));
      span {
        flex-grow: 1;
      }
      svg {
        opacity: 0.25;
        cursor: pointer;
        &:hover {
          opacity: 1;
          color: red;
        }
      }
    }
  }
  .count {
    opacity: 1;
    position: absolute;
    left: 0;
    font-weight: bold;
    font-size: 75%;
    width: auto;
    min-width: 3.2em;
    aspect-ratio: 1;
    padding: 0 4px;
    white-space: nowrap;
    display: flex;
    align-items: center;
    justify-content: center;
    &.townsfolk {
      color: $townsfolk;
    }
    &.outsider {
      color: $outsider;
    }
    &.minion {
      color: $minion;
    }
    &.demon {
      color: $demon;
    }
  }
}

.roles .modal {
  .multiple {
    display: block;
    text-align: center;
    cursor: pointer;
    &.checked,
    &:hover {
      color: red;
    }
    &.checked {
      margin-top: 10px;
    }
    svg {
      margin-right: 5px;
    }
    input {
      display: none;
    }
  }

  .warning {
    color: red;
    position: absolute;
    bottom: 20px;
    right: 20px;
    z-index: 10;
    svg {
      font-size: 150%;
      vertical-align: middle;
    }
    span {
      display: none;
      text-align: center;
      position: absolute;
      right: -20px;
      bottom: 30px;
      width: min(420px, 100%);
      background: rgba(0, 0, 0, 0.75);
      padding: 5px;
      border-radius: 10px;
      border: 2px solid black;
    }
    &:hover span {
      display: block;
    }
  }
}

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  ul.tokens {
    padding-left: 0;
    li {
      width: 72px;
      margin: 4px 5px 8px;
    }
    li.count {
      position: static;
      width: 100%;
      margin: 8px 0;
      aspect-ratio: auto;
      font-size: 1.05em;
      line-height: 1.2;
      border-radius: 0;
      box-shadow: none;
      &:hover {
        transform: none;
      }
    }
    li:has(.buttons) {
      margin-bottom: 32px;
    }
    li.selected .buttons {
      align-items: center;
      justify-content: space-between;
      top: calc(100% + 1px);
      left: -4px;
      width: calc(100% + 8px);
      svg {
        width: 24px;
        height: 24px;
        padding: 4px;
        opacity: 1;
      }
    }
  }
  .multiple {
    padding: 10px;
  }
  .button-group {
    position: sticky;
    bottom: -14px;
    z-index: 40;
    margin: 0 -12px -14px;
    padding: 8px 12px 12px;
    background: rgb(12, 12, 17);
  }
}
</style>
