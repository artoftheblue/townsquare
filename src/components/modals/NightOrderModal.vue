<template>
  <Modal
    v-if="modals.nightOrder && roles.size"
    class="night-reference"
    :class="{ wide: isWide, beside }"
    :style="{ '--row': `${rowHeight}px`, ...beside }"
    @close="toggleModal('nightOrder')"
  >
    <template #tools>
      <button
        type="button"
        class="bare"
        title="Show Character Reference"
        aria-label="Show Character Reference"
        @click="toggleModal('reference')"
      >
        <font-awesome-icon icon="address-card" />
      </button>
    </template>
    <h3>
      Night Order
      <font-awesome-icon icon="cloud-moon" />
      <span class="script">{{ edition.name || "Custom Script" }}</span>
    </h3>
    <div class="night">
      <ul class="first">
        <li class="headline">First Night</li>
        <li
          v-for="role in rolesFirstNight"
          :key="role.name"
          :class="[role.team || 'mark']"
          @mouseenter="point"
        >
          <span class="name">
            {{ role.name }}
            <span v-if="role.players.length" class="player">
              <br />
              <template v-if="!session.isSpectator">
                <button
                  v-for="(player, index) in role.players"
                  :key="index"
                  type="button"
                  class="acted"
                  :class="{ dead: player.isDead, on: hasActed(player, role) }"
                  :aria-pressed="hasActed(player, role)"
                  @click="toggleActed(player, role)"
                >
                  <font-awesome-icon
                    :icon="hasActed(player, role) ? 'square-check' : 'square'"
                  />
                  {{ nameOf(player) }}
                </button>
              </template>
              <small
                v-for="(player, index) in session.isSpectator
                  ? role.players
                  : []"
                :key="index"
                :class="{ dead: player.isDead }"
                >{{
                  nameOf(player) + (role.players.length > index + 1 ? "," : "")
                }}</small
              >
            </span>
          </span>
          <span
            v-if="role.id"
            class="icon"
            :style="{
              backgroundImage: `url(${role.icon || getImage(role)})`,
            }"
          ></span>
          <span v-if="role.firstNightReminder" class="reminder">
            <NightText :text="role.firstNightReminder" />
          </span>
        </li>
      </ul>
      <ul class="other">
        <li class="headline">Other Nights</li>
        <li
          v-for="role in rolesOtherNight"
          :key="role.name"
          :class="[role.team || 'mark']"
          @mouseenter="point"
        >
          <span
            v-if="role.id"
            class="icon"
            :style="{
              backgroundImage: `url(${role.icon || getImage(role)})`,
            }"
          ></span>
          <span class="name">
            {{ role.name }}
            <span v-if="role.players.length" class="player">
              <br />
              <template v-if="!session.isSpectator">
                <button
                  v-for="(player, index) in role.players"
                  :key="index"
                  type="button"
                  class="acted"
                  :class="{ dead: player.isDead, on: hasActed(player, role) }"
                  :aria-pressed="hasActed(player, role)"
                  @click="toggleActed(player, role)"
                >
                  <font-awesome-icon
                    :icon="hasActed(player, role) ? 'square-check' : 'square'"
                  />
                  {{ nameOf(player) }}
                </button>
              </template>
              <small
                v-for="(player, index) in session.isSpectator
                  ? role.players
                  : []"
                :key="index"
                :class="{ dead: player.isDead }"
                >{{
                  nameOf(player) + (role.players.length > index + 1 ? "," : "")
                }}</small
              >
            </span>
          </span>
          <span v-if="role.otherNightReminder" class="reminder">
            <NightText :text="role.otherNightReminder" />
          </span>
        </li>
      </ul>
    </div>
  </Modal>
</template>

<script>
import Modal from "./Modal.vue";
import NightText from "../NightText.js";
import { mapGetters, mapMutations, mapState } from "vuex";
import { town } from "../../layout.js";
import { seatName } from "../../seats.js";
import dusk from "../../assets/dusk.webp";
import dawn from "../../assets/dawn.webp";
import minionInfo from "../../assets/minioninfo.webp";
import demonInfo from "../../assets/demoninfo.webp";

const MINION_INFO =
  "If there are 7 or more players, wake all Minions: Show the *THIS IS THE DEMON* token. Point to the Demon. Show the *THESE ARE YOUR MINIONS* token. Point to the other Minions.";
const DEMON_INFO =
  "If there are 7 or more players, wake the Demon: Show the *THESE ARE YOUR MINIONS* token. Point to all Minions. Show the *THESE CHARACTERS ARE NOT IN PLAY* token. Show 3 not-in-play good character tokens.";

export default {
  components: {
    Modal,
    NightText,
  },
  computed: {
    isWide() {
      return town.width >= 1000 && town.height >= 500;
    },
    rowHeight() {
      const rows = Math.max(
        this.rolesFirstNight.length,
        this.rolesOtherNight.length,
      );
      return Math.min(Math.max(Math.floor((town.height - 136) / rows), 46), 84);
    },
    rolesFirstNight() {
      return this.orderOf("firstNight");
    },
    rolesOtherNight() {
      return this.orderOf("otherNight");
    },
    ...mapGetters(["getImage", "nightMark", "nightPosition"]),
    ...mapState([
      "roles",
      "npcs",
      "otherTravellers",
      "modals",
      "edition",
      "session",
    ]),
    ...mapState("players", ["players"]),
  },
  data() {
    return { beside: null };
  },
  methods: {
    point({ currentTarget }) {
      const { left, width } = currentTarget
        .closest(".modal")
        .getBoundingClientRect();
      const { top, height } = currentTarget.getBoundingClientRect();
      const y = Math.min(Math.max(top + height / 2, 140), town.height - 140);
      this.beside = left >= 180 && {
        "--gap": `${Math.round(left + width + 10)}px`,
        "--room": `${Math.min(Math.round(left - 24), 420)}px`,
        "--y": `${Math.round(y)}px`,
      };
    },
    orderOf(night) {
      const isFirst = night === "firstNight";
      const ofTeam = (team) =>
        this.players.filter(({ role }) => role.team === team);
      const marks = [
        {
          id: "dusk",
          name: "Dusk",
          icon: dusk,
          players: [],
          text: "Start the Night Phase.",
        },
        {
          id: "minioninfo",
          name: "Minion info",
          icon: minionInfo,
          team: "minion",
          players: ofTeam("minion"),
          text: MINION_INFO,
        },
        {
          id: "demoninfo",
          name: "Demon info & bluffs",
          icon: demonInfo,
          team: "demon",
          players: ofTeam("demon"),
          text: DEMON_INFO,
        },
        {
          id: "dawn",
          name: "Dawn",
          icon: dawn,
          players: [],
          text: "Wait a few seconds. End the Night Phase.",
        },
      ]
        .filter(({ team }) => !team || (isFirst && this.players.length > 6))
        .map(({ text, ...mark }) => ({
          ...mark,
          [`${night}Reminder`]: text,
          place: this.nightMark(mark.id, night),
        }));
      const acting = [
        ...this.roles.values(),
        ...this.otherTravellers.values(),
        ...this.npcs,
      ]
        .map((role) => ({
          ...role,
          players: this.players.filter((player) => player.role.id === role.id),
          place: this.nightPosition(role, night),
        }))
        .filter(({ team, players }) => team !== "traveller" || players.length);
      return [...marks, ...acting]
        .filter(({ place }) => place)
        .sort((a, b) => a.place - b.place);
    },
    hasActed: ({ hasResponded }, { id }) =>
      !!(hasResponded && hasResponded[id]),
    toggleActed(player, role) {
      this.$store.commit("players/update", {
        player,
        property: "hasResponded",
        value: {
          ...player.hasResponded,
          [role.id]: !this.hasActed(player, role),
        },
      });
    },
    nameOf(player) {
      return seatName(player, this.players.indexOf(player));
    },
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

h4 {
  text-transform: capitalize;
  display: flex;
  align-items: center;
  height: 20px;
  &:before,
  &:after {
    content: " ";
    width: 100%;
    height: 1px;
    border-radius: 2px;
  }
  &:before {
    margin-right: 15px;
  }
  &:after {
    margin-left: 15px;
  }
}

.fabled {
  .name {
    background: linear-gradient(90deg, $fabled, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $fabled, transparent 35%);
    }
  }
}
.loric {
  .name {
    background: linear-gradient(90deg, $loric, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $loric, transparent 35%);
    }
  }
}
.townsfolk {
  .name {
    background: linear-gradient(90deg, $townsfolk, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $townsfolk, transparent 35%);
    }
  }
}
.outsider {
  .name {
    background: linear-gradient(90deg, $outsider, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $outsider, transparent 35%);
    }
  }
}
.minion {
  .name {
    background: linear-gradient(90deg, $minion, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $minion, transparent 35%);
    }
  }
}
.demon {
  .name {
    background: linear-gradient(90deg, $demon, transparent 35%);
    .night .other & {
      background: linear-gradient(-90deg, $demon, transparent 35%);
    }
  }
}
ul {
  li {
    display: flex;
    width: 100%;
    margin-bottom: 3px;
    .icon {
      width: 6vh;
      background-size: cover;
      background-position: 0 0;
      flex-grow: 0;
      flex-shrink: 0;
      text-align: center;
      margin: 0 2px;
      &:after {
        content: " ";
        display: block;
        padding-top: 66%;
      }
    }
    &.mark .icon {
      background-size: contain;
      background-position: center;
      background-repeat: no-repeat;
    }
    .name {
      flex-grow: 0;
      flex-shrink: 0;
      width: 15%;
      text-align: right;
      font-size: 110%;
      padding: 5px;
      border-left: 1px solid rgba(255, 255, 255, 0.4);
      border-right: 1px solid rgba(255, 255, 255, 0.4);
      small {
        color: #888;
        margin-right: 5px;
        &.dead {
          text-decoration: line-through;
        }
      }
    }
    .reminder {
      position: fixed;
      padding: 5px 10px;
      left: 50%;
      bottom: 10%;
      width: min(500px, 90vw);
      transform: translateX(-50%);
      z-index: 25;
      background: rgba(0, 0, 0, 0.75);
      border-radius: 10px;
      border: 3px solid black;
      filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
      text-align: left;
      pointer-events: none;
      opacity: 0;
      transition: opacity 200ms ease-in-out;
    }
    &:hover .reminder {
      opacity: 1;
    }
  }
  &.legend {
    font-weight: bold;
    height: 20px;
    margin-top: 10px;
    li span {
      background: none;
      height: auto;
      font-family: inherit;
      font-size: inherit;
    }
    .icon:after {
      padding-top: 0;
    }
  }
}

.acted {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 26px;
  margin: 2px 0 0;
  padding: 2px 4px;
  font: inherit;
  font-size: 0.78em;
  line-height: 1.2;
  color: rgba(255, 255, 255, 0.75);
  background: none;
  border: 0;
  border-radius: 6px;
  cursor: pointer;
  .first & {
    flex-direction: row-reverse;
    text-align: right;
  }
  .other & {
    text-align: left;
  }
  &:hover {
    color: white;
    background: rgba(255, 255, 255, 0.12);
  }
  &.dead {
    text-decoration: line-through;
  }
  &.on {
    opacity: 0.5;
  }
  svg {
    flex: none;
    width: 14px;
    height: 14px;
  }
}

.night {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  > *:first-child {
    margin-right: 2vh;
  }
  > * {
    flex-grow: 0;
    flex-wrap: nowrap;
    flex-direction: column;
  }
  .headline {
    display: block;
    font-weight: bold;
    border-bottom: 1px solid rgba(255, 255, 255, 0.4);
    padding: 5px 10px;
    border-radius: 0;
    text-align: center;
  }
  .name {
    flex-grow: 1;
  }
  .first {
    .name {
      border-left: 0;
    }
  }
  .other {
    li .name {
      text-align: left;
      border-right: 0;
    }
  }
}

.wide {
  .night {
    gap: 2vw;
    > *:first-child {
      margin-right: 0;
    }
  }
  ul li:not(.headline) {
    height: calc(var(--row) - 3px);
    .icon {
      width: calc(var(--row) * 1.3);
      background-position: center;
      &:after {
        padding-top: 0;
      }
    }
    &.mark .icon {
      background-size: auto 62%;
    }
    .name {
      display: flex;
      align-items: center;
      gap: 18px;
      width: auto;
      min-width: 300px;
      padding: 0 12px;
      font-size: clamp(18px, calc(var(--row) * 0.4), 30px);
      white-space: nowrap;
    }
    .player {
      display: flex;
      gap: 2px 10px;
      br {
        display: none;
      }
    }
  }
  .first li .name {
    flex-direction: row-reverse;
  }
  .acted {
    width: auto;
    margin: 0;
    font-size: 0.85em;
  }
}

.beside ul li .reminder {
  top: var(--y);
  bottom: auto;
  width: max-content;
  max-width: var(--room);
  transform: translateY(-50%);
  background: rgba(10, 10, 14, 0.94);
}
.beside .first li .reminder {
  left: auto;
  right: var(--gap);
}
.beside .other li .reminder {
  left: var(--gap);
}

/** hide players when town square is set to "public" **/
#townsquare.public ~ .night-reference .modal .player {
  display: none;
}

@media screen and (max-width: 767.98px) {
  .modal {
    max-width: calc(100vw - 16px);
  }
  ul li .name {
    width: auto;
    flex: 1 1 auto;
    min-width: 0;
    font-size: 80%;
    hyphens: auto;
  }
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
    .icon {
      width: 36px;
    }
    .name {
      font-size: 0.92em;
    }
    .reminder {
      bottom: 16px;
      width: calc(100vw - 32px);
      background: rgb(20, 20, 28);
    }
  }
}
</style>
