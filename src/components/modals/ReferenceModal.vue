<template>
  <Modal
    v-if="modals.reference && roles.size"
    class="characters"
    :class="{ wide: isWide }"
    :style="{
      '--zoom': zoom,
      '--icon': `${grid.icon}px`,
      '--text': `${grid.text}px`,
      '--columns': grid.columns,
    }"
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
      <ListZoom />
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
            :style="symbol(getImage({ id: 'bootlegger' }))"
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
            :style="symbol(getImage(role))"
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
          <span class="icon" :style="symbol(getImage(jinx.first))"></span>
          <span class="icon" :style="symbol(getImage(jinx.second))"></span>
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
import ListZoom from "../ListZoom.vue";
import Modal from "./Modal.vue";
import { mapGetters, mapMutations, mapState } from "vuex";
import { clamp, listWidth, town } from "../../layout.js";
import { seatName } from "../../seats.js";
import { symbol } from "../../trim.js";

export default {
  components: {
    ListZoom,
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
    isWide() {
      return town.width >= 1000 && town.height >= 500;
    },
    zoom() {
      return this.grimoire.listZoom / 100;
    },
    grid() {
      const { zoom } = this;
      const width = listWidth() - 82;
      const groups = [
        this.rules.length,
        ...Object.values(this.rolesGrouped).map(({ length }) => length),
        this.jinxed.length,
      ].filter(Boolean);
      const fit = (columns) => {
        const rows = groups.reduce((sum, n) => sum + Math.ceil(n / columns), 0);
        const room = (town.height - 84 - groups.length * 11) / rows - 6;
        return {
          columns,
          room: Math.min(room, 92),
          column: width / columns - 14,
        };
      };
      const best = [2, 3, 4]
        .map(fit)
        .filter(({ columns, column }) => columns === 2 || column >= 340)
        .reduce((best, next) => (next.room > best.room ? next : best));
      const icon = Math.max(best.room, 58);
      const count = width / (Math.min(best.column, 354) * zoom);
      return {
        columns: clamp(Math.floor(count), 1, best.columns),
        icon: Math.floor(icon * zoom),
        text: clamp(icon * 0.215, 16, 20) * zoom,
      };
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
    ...mapState(["grimoire", "roles", "modals", "edition", "jinxes"]),
    ...mapState("players", ["players"]),
  },
  methods: {
    symbol,
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style lang="scss" scoped>
@use "../../vars.scss" as *;

h3 {
  svg {
    margin: 0 12px 0 4px;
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

  &.jinxed .icon + .icon {
    margin-left: -4px;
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
    width: min(calc(420px * var(--zoom)), 100%);
    font-size: calc(1em * var(--zoom));
    .icon {
      width: calc(56px * var(--zoom));
      aspect-ratio: 1;
      margin: 0 8px;
      background-size: contain;
      background-position: center;
      background-repeat: no-repeat;
      flex-shrink: 0;
      flex-grow: 0;
    }
    .role {
      line-height: 1.15;
      flex-grow: 1;
    }
    .name {
      font-weight: bold;
      display: block;
    }
    .player {
      color: #aaa;
      float: right;
      margin-left: 8px;
      font-size: 90%;
    }
    .ability {
      font-size: 90%;
    }
  }
}

.wide {
  ul {
    display: grid;
    grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
    gap: 6px 14px;
  }
  li {
    width: auto;
    min-width: 0;
    &:empty {
      display: none;
    }
    .icon {
      width: var(--icon);
    }
    .role {
      font-size: var(--text);
    }
    .ability {
      font-size: 88%;
    }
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
      width: calc(46px * var(--zoom));
      margin: 0 6px 0 2px;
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

@media screen and (max-width: 999.98px) and (min-height: 500px) {
  h3 {
    padding-bottom: 40px !important;
  }
}
</style>
