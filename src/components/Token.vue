<template>
  <div
    class="token"
    :class="[role.id, alignment && `turned-${alignment}`, { flipped }]"
    @click="setRole"
    @mouseenter="turn"
  >
    <span
      v-if="role.id"
      class="icon"
      :style="{
        backgroundImage: `url(${getImage(role, imageIndex(role, alignment))})`,
      }"
    ></span>
    <span
      v-if="role.firstNight || role.firstNightReminder"
      class="leaf-left"
    ></span>
    <span
      v-if="role.otherNight || role.otherNightReminder"
      class="leaf-right"
    ></span>
    <span v-if="reminderLeaves" :class="['leaf-top' + reminderLeaves]"></span>
    <span v-if="role.setup" class="leaf-orange"></span>
    <svg viewBox="0 0 150 150" class="name">
      <path
        id="curve"
        d="M 13 75 C 13 160, 138 160, 138 75"
        fill="transparent"
      />
      <text
        width="150"
        x="66.6%"
        text-anchor="middle"
        class="label mozilla"
        :font-size="nameToFontSize(role.name)"
      >
        <textPath xlink:href="#curve">
          {{ role.name }}
        </textPath>
      </text>
    </svg>
    <div class="edition" :class="[`edition-${role.edition}`, role.team]"></div>
    <div v-if="role.ability" class="ability">
      {{ role.ability }}
    </div>
  </div>
</template>

<script>
import { mapGetters } from "vuex";
import { imageIndex } from "../alignment.js";

export default {
  name: "Token",
  props: {
    role: {
      type: Object,
      default: () => ({}),
    },
    alignment: { type: String, default: "" },
  },
  computed: {
    reminderLeaves: function () {
      return (
        (this.role.reminders || []).length +
        (this.role.remindersGlobal || []).length
      );
    },
    ...mapGetters(["getImage"]),
  },
  emits: ["set-role"],
  data() {
    return { flipped: false };
  },
  methods: {
    imageIndex,
    nameToFontSize: (name) => (name && name.length > 10 ? "90%" : "110%"),
    setRole() {
      this.$emit("set-role");
    },
    turn() {
      const { left, width } = this.$el.getBoundingClientRect();
      this.flipped = left + width * 1.3 + 290 > window.innerWidth;
    },
  },
};
</script>

<style scoped lang="scss">
.token {
  border-radius: 50%;
  width: 100%;
  background: url("../assets/token.webp") center center;
  background-size: 100%;
  text-align: center;
  border: 3px solid black;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: border-color 250ms;

  &:hover .name .label {
    stroke: black;
    fill: white;
    @-moz-document url-prefix() {
      &.mozilla {
        stroke: none;
        filter: drop-shadow(0 1.5px 0 black) drop-shadow(0 -1.5px 0 black)
          drop-shadow(1.5px 0 0 black) drop-shadow(-1.5px 0 0 black)
          drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5));
      }
    }
  }

  .icon,
  &:before {
    background-size: 100%;
    background-repeat: no-repeat;
    background-position: center 30%;
    position: absolute;
    width: 100%;
    height: 100%;
    margin-top: 3%;
  }

  span {
    position: absolute;
    width: 100%;
    height: 100%;
    background-size: 100%;
    pointer-events: none;

    &.leaf-left {
      background-image: url("../assets/leaf-left.webp");
    }

    &.leaf-orange {
      background-image: url("../assets/leaf-orange.webp");
    }

    &.leaf-right {
      background-image: url("../assets/leaf-right.webp");
    }

    &.leaf-top1 {
      background-image: url("../assets/leaf-top1.webp");
    }

    &.leaf-top2 {
      background-image: url("../assets/leaf-top2.webp");
    }

    &.leaf-top3 {
      background-image: url("../assets/leaf-top3.webp");
    }

    &.leaf-top4 {
      background-image: url("../assets/leaf-top4.webp");
    }

    &.leaf-top5 {
      background-image: url("../assets/leaf-top5.webp");
    }

    &.leaf-top6 {
      background-image: url("../assets/leaf-top6.webp");
    }

    &.leaf-top7 {
      background-image: url("../assets/leaf-top7.webp");
    }
  }

  .name {
    width: 100%;
    height: 100%;
    font-size: 24px; // svg fonts are relative to document font size
    .label {
      fill: black;
      stroke: white;
      stroke-width: 2px;
      paint-order: stroke;
      font-family: "Papyrus", serif;
      font-weight: bold;
      text-shadow: 0 2px 2px rgba(0, 0, 0, 0.2);
      letter-spacing: 1px;

      @-moz-document url-prefix() {
        &.mozilla {
          // Vue doesn't support scoped media queries, so we have to use a second css class
          stroke: none;
          text-shadow: none;
          filter: drop-shadow(0 1.5px 0 white) drop-shadow(0 -1.5px 0 white)
            drop-shadow(1.5px 0 0 white) drop-shadow(-1.5px 0 0 white)
            drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5));
        }
      }
    }
  }

  &.turned-evil {
    border-color: #a30d0d;
    .icon {
      filter: grayscale(1) brightness(0.75) sepia(1) hue-rotate(-50deg)
        saturate(7);
    }
  }
  &.turned-good {
    border-color: #1b52d6;
    .icon {
      filter: grayscale(1) brightness(1.1) sepia(1) hue-rotate(185deg)
        saturate(7);
    }
  }

  .edition {
    position: absolute;
    right: 0;
    bottom: 5px;
    width: 30px;
    height: 30px;
    background-size: 100%;
    display: none;
  }

  .ability {
    display: flex;
    position: absolute;
    padding: 5px 10px;
    left: 120%;
    width: 250px;
    z-index: 25;
    font-size: 80%;
    background: rgba(0, 0, 0, 0.5);
    border-radius: 10px;
    border: 3px solid black;
    filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.5));
    text-align: left;
    justify-items: center;
    align-content: center;
    align-items: center;
    pointer-events: none;
    opacity: 0;
    transition: opacity 200ms ease-in-out;

    &:before {
      content: " ";
      border: 10px solid transparent;
      width: 0;
      height: 0;
      border-right-color: black;
      position: absolute;
      margin-right: 2px;
      right: 100%;
    }
  }

  &.flipped .ability {
    left: auto;
    right: 120%;
    &:before {
      right: auto;
      left: 100%;
      border-right-color: transparent;
      border-left-color: black;
    }
  }

  &:hover .ability {
    opacity: 1;
  }
}
</style>
