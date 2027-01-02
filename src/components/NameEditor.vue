<template>
  <Teleport to="#app" defer>
    <form
      ref="form"
      class="name-editor"
      :style="place"
      @submit.prevent="save"
      @keydown.esc.stop.prevent="$emit('close')"
      @focusout="leave"
    >
      <input
        ref="name"
        :value="name"
        placeholder="Name"
        aria-label="Name"
        autocomplete="off"
        spellcheck="false"
        enterkeyhint="done"
        @input="name = $event.target.value"
      />
      <input
        class="pronouns"
        :value="pronouns"
        placeholder="Pronouns"
        aria-label="Pronouns"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="done"
        @input="pronouns = $event.target.value"
      />
      <button type="submit" tabindex="-1" aria-hidden="true"></button>
    </form>
  </Teleport>
</template>

<script>
import { clamp, town } from "../layout.js";

const EDGE = 8;

export default {
  props: {
    player: { type: Object, required: true },
    plate: { type: Object, required: true },
  },
  emits: ["save", "close"],
  data() {
    return {
      name: this.player.name,
      pronouns: this.player.pronouns,
      place: null,
    };
  },
  computed: {
    layout: () => town.layout,
  },
  watch: {
    layout: { flush: "post", handler: "follow" },
  },
  mounted() {
    document.addEventListener("pointerdown", this.saveOnOutside, true);
    window.addEventListener("resize", this.follow);
    this.$nextTick(() => {
      this.follow();
      this.$refs.name.focus({ preventScroll: true });
      this.$refs.name.select();
    });
  },
  beforeUnmount() {
    document.removeEventListener("pointerdown", this.saveOnOutside, true);
    window.removeEventListener("resize", this.follow);
    cancelAnimationFrame(this.frame);
  },
  methods: {
    follow() {
      const until = performance.now() + 400;
      cancelAnimationFrame(this.frame);
      const step = () => {
        this.settle();
        if (performance.now() < until) {
          this.frame = requestAnimationFrame(step);
        }
      };
      step();
    },
    settle() {
      const { form } = this.$refs;
      if (!form) return;
      const box = this.plate.getBoundingClientRect();
      const fit = (at, size, room) => clamp(at, EDGE, room - size - EDGE);
      const x = box.left + box.width / 2 - form.offsetWidth / 2;
      const left = fit(x, form.offsetWidth, window.innerWidth);
      const top = fit(box.top, form.offsetHeight, window.innerHeight);
      this.place = {
        left: `${left}px`,
        top: `${top}px`,
        minWidth: `${box.width}px`,
      };
    },
    save() {
      this.$emit("save", {
        name: this.name.trim(),
        pronouns: this.pronouns.trim(),
      });
    },
    saveOnOutside({ target }) {
      if (!this.$refs.form.contains(target)) this.save();
    },
    leave({ relatedTarget }) {
      if (relatedTarget && !this.$refs.form.contains(relatedTarget)) {
        this.save();
      }
    },
  },
};
</script>

<style lang="scss">
.name-editor {
  position: fixed;
  z-index: 85;
  width: 176px;
  padding: 2px 6px 4px;
  background: rgba(10, 10, 14, 0.96);
  border: 3px solid var(--accent);
  border-radius: 10px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.7);
  input {
    display: block;
    width: 100%;
    padding: 2px 0;
    font: inherit;
    font-size: 1.1rem;
    line-height: 1.3;
    text-align: center;
    color: white;
    background: none;
    border: 0;
    border-radius: 0;
    outline: none;
    &::placeholder {
      color: rgba(255, 255, 255, 0.4);
    }
    &.pronouns {
      font-size: 0.9rem;
      color: rgba(255, 255, 255, 0.8);
      border-top: 1px solid rgba(255, 255, 255, 0.18);
    }
  }
  button {
    display: none;
  }
  @media (hover: none) {
    input,
    input.pronouns {
      padding: 5px 0;
      font-size: 16px;
    }
  }
  @media (max-height: 499.98px) {
    display: flex;
    width: 260px;
    padding: 0 6px;
    input.pronouns {
      border-top: 0;
      border-left: 1px solid rgba(255, 255, 255, 0.18);
    }
  }
}
</style>
