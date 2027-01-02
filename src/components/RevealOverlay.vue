<template>
  <Transition name="reveal">
    <div
      v-if="current"
      :key="current.id"
      class="reveal-backdrop"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      @keydown.esc.stop="dismiss"
    >
      <CloseButton @click="dismiss" />
      <div class="reveal">
        <p class="from">
          <font-awesome-icon icon="hat-wizard" />
          From the Storyteller
          <template v-if="position">· {{ position }}</template>
        </p>
        <h2 v-if="current.heading" class="heading">{{ current.heading }}</h2>
        <ul
          v-if="roles.length"
          class="cards"
          :class="{ many: roles.length > 2 }"
        >
          <li
            v-for="(role, index) in roles"
            :key="role.id + index"
            :class="role.team"
            :style="{ animationDelay: `${150 + index * 140}ms` }"
          >
            <Token :role="role" :alignment="current.alignment" />
            <span
              v-if="current.alignment"
              class="side"
              :class="current.alignment"
            >
              {{ current.alignment }}
            </span>
            <template v-if="current.about">
              <strong :class="role.team">{{ role.name }}</strong>
              <span class="about">{{ current.about }}</span>
            </template>
            <p v-else-if="role.ability">{{ role.ability }}</p>
          </li>
        </ul>
        <p v-if="current.note" class="note">{{ current.note }}</p>
        <div class="actions">
          <button
            v-if="browsing"
            class="btn icon ghost"
            aria-label="Older"
            :disabled="ui.reveal.index <= 0"
            @click="step(-1)"
          >
            <font-awesome-icon icon="chevron-left" />
          </button>
          <button ref="ok" class="btn primary" @click="dismiss">
            {{ browsing ? "Close" : local ? "Done" : "Got it" }}
          </button>
          <button
            v-if="browsing"
            class="btn icon ghost"
            aria-label="Newer"
            :disabled="ui.reveal.index >= session.inbox.length - 1"
            @click="step(1)"
          >
            <font-awesome-icon icon="chevron-right" />
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script>
import { mapState } from "vuex";
import CloseButton from "./CloseButton.vue";
import Token from "./Token.vue";
import { ui } from "../ui.js";
import { findRole } from "../messages.js";
import { cardChime } from "../sound.js";

export default {
  components: { CloseButton, Token },
  data() {
    return { ui };
  },
  computed: {
    ...mapState(["grimoire", "session"]),
    unseen() {
      return this.session.inbox.filter((message) => !message.seen);
    },
    local() {
      return !!(ui.reveal && ui.reveal.local);
    },
    browsing() {
      return !!(ui.reveal && !ui.reveal.local);
    },
    current() {
      if (this.local) return ui.reveal.message;
      if (this.browsing) return this.session.inbox[ui.reveal.index] || null;
      return this.unseen[0] || null;
    },
    position() {
      if (this.browsing) {
        return `${ui.reveal.index + 1} of ${this.session.inbox.length}`;
      }
      if (!this.local && this.unseen.length > 1) {
        return `${this.unseen.length} new`;
      }
      return "";
    },
    roles() {
      if (!this.current) return [];
      return this.current.roles
        .map((id) => findRole(this.$store, id))
        .filter(Boolean);
    },
  },
  watch: {
    "unseen.length"(count, before) {
      if (count <= before || this.grimoire.isMuted) return;
      if (this.unseen.slice(before).some(({ chime }) => chime)) cardChime();
    },
    current(message) {
      if (message) this.$nextTick(() => this.$refs.ok && this.$refs.ok.focus());
    },
  },
  methods: {
    dismiss() {
      if (this.local || this.browsing) {
        ui.reveal = null;
      } else if (this.current) {
        this.$store.commit("session/markMessageSeen", this.current.id);
      }
    },
    step(delta) {
      const index = ui.reveal.index + delta;
      if (index >= 0 && index < this.session.inbox.length) {
        ui.reveal = { index };
      }
    },
  },
};
</script>

<style scoped lang="scss">
@use "../vars.scss" as *;

.reveal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 250;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: radial-gradient(
    ellipse at center,
    rgba(20, 16, 30, 0.88),
    rgba(0, 0, 0, 0.96)
  );
  backdrop-filter: blur(6px);
  outline: none;
  overflow-y: auto;
}

.reveal-backdrop > .close {
  position: absolute;
  top: max(10px, env(safe-area-inset-top));
  right: max(10px, env(safe-area-inset-right));
  z-index: 1;
}

.reveal {
  width: min(760px, 100%);
  max-height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  text-align: center;
}

.from {
  margin: 0;
  font-size: 0.8em;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.55);
  display: flex;
  gap: 8px;
  align-items: center;
}

.heading {
  margin: 0;
  font-family: PiratesBay, sans-serif;
  font-weight: normal;
  font-size: clamp(1.8em, 6vmin, 3em);
  line-height: 1.1;
  text-shadow: 0 4px 18px rgba(0, 0, 0, 0.8);
}

.cards {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 22px;
  li {
    width: clamp(130px, 26vmin, 210px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    animation: card-in 650ms cubic-bezier(0.2, 0.9, 0.3, 1.15) both;
    :deep(.token) {
      width: 100%;
      font-size: 1.1em;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.8);
      cursor: default;
    }
    :deep(.ability) {
      display: none !important;
    }
    strong {
      font-family: PiratesBay, sans-serif;
      font-weight: normal;
      font-size: 1.4em;
      line-height: 1.1;
    }
    p {
      margin: 0;
      font-size: 0.8em;
      line-height: 1.35;
      color: rgba(255, 255, 255, 0.8);
    }
  }
  &.many li {
    width: clamp(110px, 20vmin, 170px);
  }
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: perspective(900px) rotateY(80deg) scale(0.85);
  }
}

.about {
  max-width: 100%;
  padding: 2px 16px 3px;
  font-size: 1.25em;
  line-height: 1.3;
  overflow-wrap: anywhere;
  border: 3px solid black;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.5);
}

.side {
  padding: 1px 14px 2px;
  font-weight: bold;
  text-transform: capitalize;
  border-radius: 999px;
  background: $townsfolk;
  &.evil {
    background: $demon;
  }
}

.note {
  margin: 0;
  max-width: 560px;
  padding: 12px 16px;
  font-size: 1.05em;
  line-height: 1.4;
  white-space: pre-wrap;
  border-radius: var(--radius);
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.actions {
  display: flex;
  align-items: center;
  gap: 10px;
  .btn.primary {
    min-width: 140px;
    padding: 10px 24px;
    font-size: 1.05em;
  }
}

.reveal-enter-active,
.reveal-leave-active {
  transition: opacity 250ms ease;
}
.reveal-enter-from,
.reveal-leave-to {
  opacity: 0;
}

@media (max-width: 600px) {
  .cards {
    gap: 14px;
    li {
      width: clamp(110px, 38vw, 170px);
    }
    &.many li {
      width: clamp(96px, 28vw, 140px);
    }
  }
}
</style>
