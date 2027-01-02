<template>
  <Modal
    v-if="modals.reminder && availableReminders.length && players[playerIndex]"
    class="chooser"
    :style="{ '--size': size }"
    @close="toggleModal('reminder')"
  >
    <h3>Choose a reminder token:</h3>
    <SearchField v-model="query" @pick="pick" />
    <ul class="reminders">
      <li
        v-for="reminder in shown"
        :key="reminder.role + ' ' + reminder.name"
        class="reminder"
        :class="[reminder.role]"
        @click="addReminder(reminder)"
      >
        <span
          class="icon"
          :style="{
            backgroundImage: `url(${getImage({ ...reminder, id: reminder.role })})`,
          }"
        ></span>
        <span class="text">{{ reminder.name }}</span>
      </li>
    </ul>
  </Modal>
</template>

<script>
import { askText } from "../../ui.js";
import { fitTokens, reminderId } from "../../layout.js";
import Modal from "./Modal.vue";
import SearchField from "../SearchField.vue";
import { matches } from "../../search.js";
import { mapGetters, mapMutations, mapState } from "vuex";

/**
 * Helper function that maps a reminder name with a role-based object that provides necessary visual data.
 * @param role The role for which the reminder should be generated
 * @return {function(*): {image: string|string[]|string|*, role: *, name: *, imageAlt: string|*}}
 */
const mapReminder =
  ({ id, image, imageAlt }) =>
  (name) => ({
    role: id,
    image,
    imageAlt,
    name,
  });

export default {
  components: { Modal, SearchField },
  data() {
    return { query: "" };
  },
  props: { playerIndex: { type: [Number, String], default: undefined } },
  computed: {
    availableReminders() {
      const { roles, npcs, bluffs, otherTravellers } = this.$store.state;
      const inUse = [...this.players.map(({ role }) => role), ...bluffs];
      const isInUse = ({ id }) => inUse.some((role) => role.id === id);
      const own = (role) => role.reminders.map(mapReminder(role));
      const all = [
        ...[...roles.values()].flatMap((role) => [
          ...(isInUse(role) ? own(role) : []),
          ...(role.remindersGlobal || []).map(mapReminder(role)),
        ]),
        ...npcs.flatMap(own),
        ...[...otherTravellers.values()].filter(isInUse).flatMap(own),
        { role: "good", name: "Good" },
        { role: "evil", name: "Evil" },
        { role: "custom", name: "Custom note" },
      ];
      const keys = all.map(({ role, name }) => `${role} ${name}`);
      return all.filter((_, index) => keys.indexOf(keys[index]) === index);
    },
    size() {
      const counts = [this.availableReminders.length];
      return fitTokens(counts, { chrome: 140, share: 0.14, margin: 18 });
    },
    shown() {
      return this.availableReminders.filter(({ role, name }) => {
        const { name: owner } = this.$store.getters.rolesJSONbyId.get(role) ||
          this.$store.state.roles.get(role) || { name: "" };
        return matches(name, this.query) || matches(owner, this.query);
      });
    },
    ...mapGetters(["getImage"]),
    ...mapState(["modals"]),
    ...mapState("players", ["players"]),
  },
  watch: {
    "modals.reminder"() {
      this.query = "";
    },
  },
  methods: {
    pick() {
      if (this.query && this.shown.length === 1)
        this.addReminder(this.shown[0]);
    },
    async addReminder(reminder) {
      const player = this.$store.state.players.players[this.playerIndex];
      let added = reminder;
      if (reminder.role === "custom") {
        const name = await askText("Custom reminder", {
          placeholder: "Reminder text",
          confirm: "Add",
        });
        if (!name) return;
        added = { role: "custom", name };
      }
      const id = reminderId();
      this.$store.commit("players/update", {
        player,
        property: "reminders",
        value: [...player.reminders, { ...added, id, order: id }],
      });
      this.$store.commit("toggleModal", "reminder");
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
ul.reminders .reminder {
  background: url("../../assets/reminder.webp") center center;
  background-size: 100%;
  width: var(--size);
  height: var(--size);
  display: flex;
  justify-content: center;
  align-items: center;
  margin: 9px;

  border-radius: 50%;
  border: 3px solid black;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  line-height: 100%;
  transition: transform 500ms ease;

  .icon {
    position: absolute;
    top: 0;
    width: 90%;
    height: 90%;
    background-size: 100%;
    background-position: center center;
    background-repeat: no-repeat;
  }

  .text {
    color: black;
    font-size: calc(var(--size) * 0.13);
    font-weight: bold;
    text-align: center;
    top: 28%;
    width: 80%;
    line-height: 1;
  }

  &:hover {
    transform: scale(1.2);
  }
}

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  ul.reminders .reminder {
    width: 80px;
    height: 80px;
    margin: 6px;
    .text {
      font-size: 13px;
    }
  }
}
</style>
