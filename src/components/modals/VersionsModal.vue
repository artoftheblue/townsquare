<template>
  <Modal
    v-if="modals.versions"
    class="versions"
    @close="toggleModal('versions')"
  >
    <h3>Version history</h3>
    <div class="log">
      <ol ref="index" class="index">
        <li v-for="release in releases" :key="release.version">
          <button
            type="button"
            :class="{ active: release.version === current }"
            @click="jump(release.version)"
          >
            <b>{{ release.version }}</b>
            <time :datetime="release.date">{{
              dayOf(release.date, "short")
            }}</time>
          </button>
        </li>
      </ol>
      <div ref="notes" class="notes" tabindex="0" @scroll.passive="follow">
        <article
          v-for="release in releases"
          :key="release.version"
          :data-version="release.version"
        >
          <header>
            <h4>{{ release.version }}</h4>
            <span class="title">{{ release.title }}</span>
            <time :datetime="release.date">{{ dayOf(release.date) }}</time>
          </header>
          <section
            v-for="section in release.sections"
            :key="section.title"
            :class="section.title.toLowerCase()"
          >
            <h5>{{ section.title }}</h5>
            <ul>
              <li v-for="note in section.notes" :key="note">{{ note }}</li>
            </ul>
          </section>
        </article>
      </div>
    </div>
    <footer>
      <span>
        Fork of
        <a href="https://clocktower.live" target="_blank">clocktower.live</a>
        (<a href="https://github.com/nicholas-eden/townsquare" target="_blank"
          >nicholas-eden/townsquare</a
        >), originally
        <a href="https://github.com/bra1n/townsquare" target="_blank"
          >bra1n/townsquare</a
        >
        by Steffen Baumgart
      </span>
      <a
        href="https://github.com/artoftheblue/townsquare/blob/main/LICENSE"
        target="_blank"
        >GPL-3.0</a
      >
      <span class="owner">© {{ years }} Artemis Feidenheimer</span>
    </footer>
  </Modal>
</template>

<script>
import { mapMutations, mapState } from "vuex";
import Modal from "./Modal.vue";
import { dayOf, releases } from "../../history.js";

const FIRST_YEAR = 2026;

export default {
  components: { Modal },
  data() {
    return {
      releases,
      current: "",
      chosen: "",
    };
  },
  computed: {
    ...mapState(["modals"]),
    years() {
      const year = new Date().getFullYear();
      return year > FIRST_YEAR ? `${FIRST_YEAR}–${year}` : `${FIRST_YEAR}`;
    },
  },
  watch: {
    "modals.versions"() {
      this.current = releases[0].version;
    },
  },
  methods: {
    dayOf,
    jump(version) {
      const { notes } = this.$refs;
      const target = [...notes.children].find(
        ({ dataset }) => dataset.version === version,
      );
      notes.scrollTop = target.offsetTop;
      this.current = version;
      this.chosen = version;
    },
    follow() {
      const { notes, index } = this.$refs;
      if (!notes) return;
      const top = notes.scrollTop + 24;
      const articles = [...notes.children];
      const isAtEnd =
        notes.scrollTop + notes.clientHeight >= notes.scrollHeight - 2;
      const seen = articles.filter(({ offsetTop }) => offsetTop <= top).at(-1);
      const last = isAtEnd && this.chosen;
      this.current = last || (seen || articles[0]).dataset.version;
      this.chosen = "";
      this.$nextTick(() => {
        const row = index?.querySelector(".active");
        if (!row) return;
        const { offsetTop, offsetHeight } = row.parentElement;
        const end = offsetTop + offsetHeight + 1 - index.clientHeight;
        index.scrollTop = Math.min(offsetTop, Math.max(end, index.scrollTop));
      });
    },
    ...mapMutations(["toggleModal"]),
  },
};
</script>

<style scoped lang="scss">
.versions {
  :deep(.modal:not(.maximized)) {
    width: min(1060px, 94%);
    max-width: none;
    height: min(900px, calc(100% - 32px));
    max-height: none;
  }
  :deep(.modal) {
    overflow: hidden;
    background: rgba(10, 10, 14, 0.95);
  }
  :deep(.modal > .slot) {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
}

h3 {
  flex: none;
}

.log {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 18px;
  padding-top: 10px;
}

.index,
.notes {
  position: relative;
  min-height: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
}

.index {
  flex: none;
  width: 210px;
  margin: 0;
  padding: 0;
  list-style: none;
  button {
    width: 100%;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    padding: 7px 10px;
    font: inherit;
    font-size: 0.85em;
    line-height: 1.2;
    color: rgba(255, 255, 255, 0.75);
    background: none;
    border: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    outline: none;
    cursor: pointer;
    &:hover {
      color: white;
      background: rgba(255, 255, 255, 0.08);
    }
    &:focus-visible {
      box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.55);
    }
    &.active {
      color: white;
      background: var(--accent);
    }
  }
  time {
    font-size: 0.9em;
    opacity: 0.8;
  }
}

.notes {
  flex: 1;
  min-width: 0;
  padding-right: 12px;
  text-align: left;
  line-height: 1.4;
  outline: none;
}

article {
  padding-bottom: 22px;
  &:last-child {
    padding-bottom: 8px;
  }
  header {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    align-items: baseline;
    gap: 12px;
    padding: 6px 0;
    background: rgb(12, 12, 16);
    border-bottom: 1px solid rgba(255, 255, 255, 0.25);
    h4 {
      margin: 0;
      font-size: 1.2em;
      text-align: left;
    }
    .title {
      flex: 1;
      min-width: 0;
      font-size: 1.1em;
      font-weight: bold;
    }
    time {
      flex: none;
      font-size: 0.85em;
      opacity: 0.75;
    }
  }
}

section {
  display: flex;
  gap: 14px;
  padding-top: 12px;
  h5 {
    flex: none;
    width: 84px;
    margin: 0;
    font-family: inherit;
    font-size: 0.95em;
    text-align: left;
    line-height: 1.45;
    color: var(--tone, white);
  }
  &.new {
    --tone: #6ea8ff;
  }
  &.changed {
    --tone: #e8c468;
  }
  &.fixed {
    --tone: #6fd08c;
  }
  &.removed {
    --tone: #ff8a80;
  }
  ul {
    flex: 1;
    min-width: 0;
    display: block;
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: left;
    line-height: 1.4;
  }
  li {
    position: relative;
    padding: 0 0 6px 16px;
    font-size: 0.95em;
    overflow-wrap: anywhere;
    &:before {
      content: "";
      position: absolute;
      left: 2px;
      top: 0.6em;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--tone, rgba(255, 255, 255, 0.6));
    }
  }
}

a {
  color: white;
  text-decoration: underline;
  text-decoration-color: rgba(255, 255, 255, 0.4);
  text-underline-offset: 2px;
  &:hover {
    text-decoration-color: white;
  }
}

footer {
  flex: none;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 20px;
  margin-top: 10px;
  padding-top: 8px;
  font-size: 0.85em;
  line-height: 1.4;
  text-align: left;
  border-top: 1px solid rgba(255, 255, 255, 0.25);
  .owner {
    flex: 1 0 100%;
  }
}

@media screen and (max-width: 767.98px) {
  .log {
    padding-top: 4px;
  }
  .index {
    display: none;
  }
  .notes {
    padding-right: 4px;
  }
  article header {
    flex-wrap: wrap;
    gap: 0 10px;
    .title {
      order: 3;
      flex: 1 0 100%;
    }
    h4 {
      flex: 1;
    }
  }
  section {
    flex-direction: column;
    gap: 4px;
    h5 {
      width: auto;
    }
  }
}
</style>
