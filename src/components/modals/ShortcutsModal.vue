<template>
  <Modal
    v-if="modals.shortcuts"
    class="shortcuts"
    @close="toggleModal('shortcuts')"
  >
    <h3>Keyboard shortcuts</h3>
    <div class="groups">
      <section v-for="group in groups" :key="group.title">
        <h4>{{ group.title }}</h4>
        <table>
          <tbody>
            <tr v-for="[keys, label] in group.keys" :key="label">
              <th>
                <kbd v-for="key in keys.split(' ')" :key="key">{{ key }}</kbd>
              </th>
              <td>{{ label }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </Modal>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import Modal from "./Modal.vue";
import { shortcuts } from "../../shortcuts.js";

export default {
  components: { Modal },
  computed: {
    ...mapState(["modals", "session"]),
    groups() {
      const { sessionId, isSpectator } = this.session;
      const isShown = {
        offline: !sessionId,
        guest: isSpectator || !sessionId,
        player: isSpectator,
        storyteller: !isSpectator,
      };
      return shortcuts
        .map(({ title, keys }) => ({
          title,
          keys: keys.filter(([, , who]) => !who || isShown[who]),
        }))
        .filter(({ keys }) => keys.length);
    },
  },
  methods: mapMutations(["toggleModal"]),
};
</script>

<style scoped lang="scss">
.groups {
  width: min(760px, 74vw);
  columns: 2 280px;
  column-gap: 28px;
  padding: 6px 4px 0;
}

section {
  break-inside: avoid;
  padding-bottom: 14px;
}

h4 {
  text-align: left;
  font-size: 1em;
  padding-bottom: 4px;
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.9em;
}

tr {
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

th,
td {
  padding: 5px 0;
  text-align: left;
  font-weight: normal;
}

th {
  width: 84px;
  white-space: nowrap;
}

kbd {
  display: inline-block;
  min-width: 24px;
  margin-right: 4px;
  padding: 1px 6px;
  text-align: center;
  font: inherit;
  font-size: 0.85em;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-bottom-width: 2px;
}
</style>
