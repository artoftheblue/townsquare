<template>
  <Modal
    v-if="modals.npc"
    class="chooser"
    :style="{ '--size': size }"
    @close="toggleModal('npc')"
  >
    <h3>Add a Fabled or Loric character</h3>
    <nav class="folder-tabs above">
      <button
        v-for="team in ['fabled', 'loric']"
        :key="team"
        :class="{ active: type === team }"
        @click="type = team"
      >
        {{ team === "fabled" ? "Fabled" : "Loric" }}
      </button>
    </nav>
    <div class="sheet tabbed">
      <ul class="tokens">
        <li
          v-for="role in available"
          :key="role.id"
          :class="[role.team]"
          @click="add(role)"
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
import { fitTokens } from "../../layout.js";

export default {
  components: { Token, Modal },
  data() {
    return { type: "fabled" };
  },
  computed: {
    ...mapState(["modals", "npcs", "otherNpcs"]),
    size() {
      const count = [...this.otherNpcs.values()].filter(
        ({ team }) => team === this.type,
      ).length;
      return fitTokens([count], { chrome: 140, share: 0.15, margin: 18 });
    },
    available() {
      return [...this.otherNpcs.values()].filter(
        ({ id, team }) =>
          team === this.type && !this.npcs.some((npc) => npc.id === id),
      );
    },
  },
  methods: {
    add(role) {
      this.$store.commit("setNpcs", { npcs: role });
      this.toggleModal("npc");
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

@media screen and (max-width: 767.98px), (max-height: 499.98px) {
  ul.tokens li {
    width: 72px;
    margin: 4px 5px 8px;
  }
}
</style>
