<template>
  <Modal v-if="modals.edition" class="editions" @close="toggleModal('edition')">
    <template v-if="isCustom" #tools>
      <button
        type="button"
        class="bare back"
        title="Back"
        aria-label="Back"
        @click="isCustom = false"
      >
        <font-awesome-icon icon="arrow-left" />
      </button>
    </template>
    <div v-if="!isCustom">
      <h3>Select an edition:</h3>
      <ul class="editions">
        <li
          v-for="edition in editions"
          :key="edition.id"
          class="edition"
          :class="['edition-' + edition.id]"
          :style="{
            backgroundImage: `url(${$editionUrl(edition.id)})`,
          }"
          @click="loadOfficial(edition)"
        >
          {{ edition.name }}
        </li>
        <li
          class="edition edition-custom"
          :style="{
            backgroundImage: `url(${$editionUrl('custom')})`,
          }"
          @click="isCustom = true"
        >
          Custom script
        </li>
      </ul>
    </div>
    <div v-else class="custom">
      <h3>Load a custom script</h3>
      <input
        ref="upload"
        type="file"
        accept="application/json"
        @change="handleUpload"
      />
      <div class="columns">
        <ul class="sources">
          <li>
            <button @click="openUpload">
              <font-awesome-icon icon="file-arrow-up" />Upload JSON
            </button>
          </li>
          <li>
            <button @click="promptURL">
              <font-awesome-icon icon="link" />Enter a link
            </button>
          </li>
          <li>
            <button @click="readFromClipboard">
              <font-awesome-icon icon="clipboard" />Paste JSON from the
              clipboard
            </button>
          </li>
          <li>
            <a href="https://script.bloodontheclocktower.com/" target="_blank">
              <font-awesome-icon icon="arrow-up-right-from-square" />Script Tool
            </a>
          </li>
          <li>
            <a
              href="https://github.com/artoftheblue/townsquare#custom-character-support"
              target="_blank"
            >
              <font-awesome-icon icon="book" />Custom character guide
            </a>
          </li>
        </ul>
        <div class="library">
          <section v-for="group in groups" :key="group.title">
            <h4>{{ group.title }}</h4>
            <div class="table">
              <button
                v-for="script in group.scripts"
                :key="script.name"
                :class="{ active: edition.name === script.name }"
                @click="loadScript(script)"
              >
                <span>{{ script.name }}</span>
                <small v-if="script.author">{{ script.author }}</small>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  </Modal>
</template>

<script>
import { askText, tell } from "../../ui.js";
import editionJSON from "../../editions";
import customsJSON from "../../customs";
import scriptsJSON from "../../scripts";
import { mapGetters, mapMutations, mapState } from "vuex";
import Modal from "./Modal.vue";

const baseName = ({ name }) => name.replace(/ v?[\d.]+$/, "");

const known = scriptsJSON.map(baseName);
const fromCustoms = (group, list) =>
  list
    .map(([meta, ...roles]) => ({ ...meta, group, roles }))
    .filter((script) => !known.includes(baseName(script)));

const scripts = [
  ...scriptsJSON,
  ...fromCustoms("More scripts", customsJSON.standard),
  ...fromCustoms("Teensyville", customsJSON.teensyville),
];

export default {
  components: {
    Modal,
  },
  data: function () {
    return {
      editions: editionJSON,
      isCustom: false,
    };
  },
  computed: {
    ...mapGetters(["clean"]),
    ...mapState(["modals", "edition"]),
    groups() {
      const titles = [...new Set(scripts.map(({ group }) => group))];
      return titles.map((title) => ({
        title,
        scripts: scripts.filter(({ group }) => group === title),
      }));
    },
  },
  methods: {
    openUpload() {
      this.$refs.upload.click();
    },
    handleUpload() {
      const file = this.$refs.upload.files[0];
      if (file && file.size) {
        const reader = new FileReader();
        reader.addEventListener("load", () => {
          try {
            const roles = JSON.parse(reader.result);
            this.parseRoles(roles);
          } catch (e) {
            tell("Could not read the custom script", { message: e.message });
          }
          this.$refs.upload.value = "";
        });
        reader.readAsText(file);
      }
    },
    async promptURL() {
      const url = await askText("Load a script from a link", {
        placeholder: "https://…/custom-script.json",
        confirm: "Load",
      });
      if (url) {
        this.handleURL(url);
      }
    },
    async handleURL(url) {
      try {
        const res = await fetch(url);
        this.parseRoles(await res.json());
      } catch (e) {
        tell("Could not load the custom script", { message: e.message });
      }
    },
    async readFromClipboard() {
      try {
        const text = await navigator.clipboard.readText();
        this.parseRoles(JSON.parse(text));
      } catch (e) {
        tell("Could not read the custom script", { message: e.message });
      }
    },
    loadOfficial(edition) {
      this.$store.commit("setNpcs");
      this.$store.commit("setEdition", edition);
    },
    loadScript({ roles, ...meta }) {
      this.parseRoles([{ ...meta, group: undefined, id: "_meta" }, ...roles]);
    },
    parseRoles(roles) {
      if (!roles || !roles.length) return;
      roles = roles.map((role) =>
        typeof role === "string" ? { id: role } : role,
      );
      const metaIndex = roles.findIndex(({ id }) => id === "_meta");
      let meta = {};
      if (metaIndex > -1) {
        meta = { ...roles.splice(metaIndex, 1).pop() };
      }
      ["firstNight", "otherNight"].forEach((night) => {
        if (meta[night]) meta[night] = meta[night].map(this.clean);
      });
      this.$store.commit("setNpcs");
      this.$store.commit("setCustomRoles", roles);
      this.$store.commit(
        "setEdition",
        Object.assign({}, meta, { id: "custom" }),
      );
      this.isCustom = false;
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
ul.editions .edition {
  font-family: PiratesBay, sans-serif;
  letter-spacing: 1px;
  text-align: center;
  padding-top: 15%;
  background-position: center center;
  background-size: 100% auto;
  background-repeat: no-repeat;
  width: 30%;
  margin: 5px;
  font-size: 120%;
  text-shadow:
    -1px -1px 0 #000,
    1px -1px 0 #000,
    -1px 1px 0 #000,
    1px 1px 0 #000,
    0 0 5px rgba(0, 0, 0, 0.75);
  cursor: pointer;
  &:hover {
    color: red;
  }
}

.custom {
  width: min(900px, 74vw);
  margin: 0 auto;
  input[type="file"] {
    display: none;
  }
}

.columns {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  margin-top: 14px;
}

.sources {
  flex: none;
  display: block;
  li {
    border-top: 1px solid rgba(255, 255, 255, 0.12);
    &:first-child {
      border-top: 0;
    }
  }
  button,
  a {
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 9px 10px;
    font: inherit;
    font-size: 0.9em;
    line-height: 1.25;
    text-align: left;
    text-decoration: none;
    color: white;
    background: none;
    border: 0;
    border-radius: 6px;
    cursor: pointer;
    &:hover {
      background: rgba(255, 255, 255, 0.1);
    }
    svg {
      flex: none;
      width: 18px;
      color: rgba(255, 255, 255, 0.7);
    }
  }
}

.library {
  flex: 1;
  min-width: 0;
  section + section {
    margin-top: 14px;
  }
  h4 {
    text-align: left;
    font-size: 1em;
    padding: 6px 0 4px;
  }
}

.table {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  overflow: hidden auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 8px;
  button {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    padding: 7px 10px;
    margin: 0 -1px -1px 0;
    font: inherit;
    font-size: 0.85em;
    text-align: left;
    color: white;
    background: none;
    border: 0;
    border-right: 1px solid rgba(255, 255, 255, 0.12);
    border-bottom: 1px solid rgba(255, 255, 255, 0.12);
    cursor: pointer;
    &:hover,
    &:focus-visible {
      background: rgba(255, 255, 255, 0.12);
      outline: none;
    }
    &.active {
      background: rgba(31, 101, 255, 0.45);
    }
    span {
      min-width: 0;
      line-height: 1.2;
    }
    small {
      flex: none;
      max-width: 40%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      color: rgba(255, 255, 255, 0.55);
    }
  }
}

@media screen and (max-width: 767.98px) {
  .custom {
    width: 100%;
  }
  .columns {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }
}

@media (hover: none) {
  .sources button,
  .sources a,
  .table button {
    min-height: 44px;
    align-items: center;
  }
}
</style>
