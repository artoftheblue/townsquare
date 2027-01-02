<template>
  <Modal
    v-if="modals.reference && roles.size"
    class="characters"
    @close="toggleModal('reference')"
  >
    <template #tools>
      <button
        type="button"
        class="bare"
        title="Show Night Order"
        aria-label="Show Night Order"
        @click="toggleModal('nightOrder')"
      >
        <font-awesome-icon icon="cloud-moon" />
      </button>
    </template>
    <h3>
      Character Reference
      <font-awesome-icon icon="address-card" />
      <span class="script">{{ edition.name || "Custom Script" }}</span>
    </h3>
    <div v-if="rules.length" class="team loric">
      <aside>
        <h4>Rules</h4>
      </aside>
      <ul>
        <li v-for="(rule, index) in rules" :key="index">
          <span
            class="icon"
            :style="{
              backgroundImage: `url(${getImage({ id: 'bootlegger' })})`,
            }"
          ></span>
          <div class="role">
            <span class="ability">{{ rule }}</span>
          </div>
        </li>
        <li></li>
        <li></li>
      </ul>
    </div>

    <div
      v-for="(teamRoles, team) in rolesGrouped"
      :key="team"
      :class="['team', team]"
    >
      <aside>
        <h4>{{ team }}</h4>
      </aside>
      <ul>
        <li v-for="role in teamRoles" :key="role.id" :class="[team]">
          <span
            v-if="role.id"
            class="icon"
            :style="{
              backgroundImage: `url(${getImage(role)})`,
            }"
          ></span>
          <div class="role">
            <span v-if="Object.keys(playersByRole).length" class="player">{{
              playersByRole[role.id] ? playersByRole[role.id].join(", ") : ""
            }}</span>
            <span class="name">{{ role.name }}</span>
            <span class="ability">{{ role.ability }}</span>
          </div>
        </li>
        <li :class="[team]"></li>
        <li :class="[team]"></li>
      </ul>
    </div>

    <div v-if="jinxed.length" class="team jinxed">
      <aside>
        <h4>Jinxed</h4>
      </aside>
      <ul>
        <li v-for="(jinx, index) in jinxed" :key="index">
          <span
            class="icon"
            :style="{
              backgroundImage: `url(${getImage(jinx.first)})`,
            }"
          ></span>
          <span
            class="icon"
            :style="{
              backgroundImage: `url(${getImage(jinx.second)})`,
            }"
          ></span>
          <div class="role">
            <span class="name"
              >{{ jinx.first.name }} & {{ jinx.second.name }}</span
            >
            <span class="ability">{{ jinx.reason }}</span>
          </div>
        </li>
        <li></li>
        <li></li>
      </ul>
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal.vue";
import { mapGetters, mapMutations, mapState } from "vuex";
import { seatName } from "../../seats.js";

export default {
  components: {
    Modal,
  },
  computed: {
    /**
     * Return a list of jinxes in the form of role IDs and a reason
     * @returns {*[]} [{first, second, reason}]
     */
    jinxed: function () {
      const jinxed = [];
      this.roles.forEach((role) => {
        new Map([
          ...(this.jinxes.get(role.id) || []),
          ...(role.jinxes || []),
        ]).forEach((reason, id) => {
          const second = this.roles.get(id);
          if (second) jinxed.push({ first: role, second, reason });
        });
      });
      return jinxed;
    },
    rules() {
      return [this.edition.bootlegger || []].flat();
    },
    rolesGrouped: function () {
      const rolesGrouped = {};
      this.roles.forEach((role) => {
        if (!rolesGrouped[role.team]) {
          rolesGrouped[role.team] = [];
        }
        rolesGrouped[role.team].push(role);
      });
      delete rolesGrouped["traveller"];
      return rolesGrouped;
    },
    playersByRole: function () {
      const players = {};
      this.players.forEach((player, index) => {
        const { role } = player;
        if (role && role.id && role.team !== "traveller") {
          if (!players[role.id]) {
            players[role.id] = [];
          }
          players[role.id].push(seatName(player, index));
        }
      });
      return players;
    },
    ...mapGetters(["getImage"]),
    ...mapState(["roles", "modals", "edition", "jinxes"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style lang="scss" scoped>
@use "../../vars.scss" as *;

h3 {
  svg {
    vertical-align: middle;
  }
}

.townsfolk {
  .name {
    color: $townsfolk;
  }
  aside {
    background: linear-gradient(-90deg, $townsfolk, transparent);
  }
}
.outsider {
  .name {
    color: $outsider;
  }
  aside {
    background: linear-gradient(-90deg, $outsider, transparent);
  }
}
.minion {
  .name {
    color: $minion;
  }
  aside {
    background: linear-gradient(-90deg, $minion, transparent);
  }
}
.demon {
  .name {
    color: $demon;
  }
  aside {
    background: linear-gradient(-90deg, $demon, transparent);
  }
}

.jinxed {
  .name {
    color: $fabled;
  }
  aside {
    background: linear-gradient(-90deg, $fabled, transparent);
  }
}

.team {
  display: flex;
  align-items: stretch;
  width: 100%;
  &:not(:last-child):after {
    content: " ";
    display: block;
    width: 25%;
    height: 1px;
    background: linear-gradient(90deg, #ffffffaa, transparent);
    position: absolute;
    left: 0;
    bottom: 0;
  }
  aside {
    width: 30px;
    display: flex;
    flex-grow: 0;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    align-content: center;
    overflow: hidden;
    text-shadow: 0 0 4px black;
  }

  h4 {
    text-transform: uppercase;
    text-align: center;
    transform: rotate(90deg);
    transform-origin: center;
    font-size: 80%;
  }

  &.jinxed {
    .icon {
      margin: 0 -5px;
    }
  }
}

ul {
  flex-grow: 1;
  display: flex;
  padding: 5px 0;

  li {
    display: flex;
    align-items: center;
    flex-grow: 1;
    width: min(420px, 100%);
    .icon {
      width: 8vh;
      background-size: cover;
      background-position: 0 -5px;
      flex-shrink: 0;
      flex-grow: 0;
      &:after {
        content: " ";
        display: block;
        padding-top: 75%;
      }
    }
    .role {
      line-height: 80%;
      flex-grow: 1;
    }
    .name {
      font-weight: bold;
      font-size: 75%;
      display: block;
    }
    .player {
      color: #888;
      float: right;
      font-size: 60%;
    }
    .ability {
      font-size: 70%;
    }
  }
}

/** break into 1 column below 1200px **/
@media screen and (max-width: 1199.98px) {
  .modal {
    max-width: 60%;
  }
  ul {
    li {
      .icon {
        width: 6vh;
      }
      .role {
        line-height: 100%;
      }
      .name {
        font-size: 100%;
      }
      .player {
        font-size: 100%;
      }
      .ability {
        font-size: 90%;
      }
    }
  }
}

/** trim icon size on maximized one-column sheet **/
@media screen and (max-width: 991.98px) {
  .characters .modal.maximized ul li .icon {
    width: 5.1vh;
  }
}

/** hide players when town square is set to "public" **/
#townsquare.public ~ .characters .modal .player {
  display: none;
}

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  h3 {
    margin: 0;
    padding: 0 96px 8px 4px;
    text-align: left;
    line-height: 1.15;
    svg {
      display: none;
    }
    .script {
      display: block;
      font-size: 0.78em;
      opacity: 0.7;
    }
  }
  ul li {
    padding: 5px 0;
    .icon {
      width: 46px !important;
    }
    .name {
      display: inline;
    }
    .player {
      font-size: 85%;
    }
    .ability {
      display: block;
      font-size: 88%;
      line-height: 1.25;
    }
    &:empty {
      display: none;
    }
  }
}
</style>
