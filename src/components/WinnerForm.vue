<template>
  <div class="winner-form">
    <div
      ref="sides"
      class="sides"
      role="radiogroup"
      aria-label="Winner"
      @keydown.left.prevent="form.winner = 'good'"
      @keydown.right.prevent="form.winner = 'evil'"
    >
      <button
        v-for="side in ['good', 'evil']"
        :key="side"
        type="button"
        class="side"
        :class="[side, { active: form.winner === side }]"
        role="radio"
        :aria-checked="form.winner === side"
        :aria-label="faces[side].name"
        @click="form.winner = side"
      >
        <Token :role="faces[side]" />
      </button>
    </div>
    <label class="pace">
      <span>Time per character</span>
      <RangeSlider
        v-model="form.pace"
        :min="PACE.min"
        :max="PACE.max"
        :step="PACE.step"
        label="Time per character"
      />
      <output>{{ form.pace }} s</output>
    </label>
    <div v-if="form.order.length" class="order">
      <div class="sort">
        <button type="button" class="btn" @click="flip(0)">
          <b>1</b>{{ SORTS[form.sort[0]].label }}
        </button>
        <button
          type="button"
          class="bare"
          title="Swap"
          aria-label="Swap which comes first"
          @click="swap"
        >
          <font-awesome-icon icon="right-left" />
        </button>
        <button type="button" class="btn" @click="flip(1)">
          <b>2</b>{{ SORTS[form.sort[1]].label }}
        </button>
      </div>
      <div
        ref="box"
        class="box"
        :class="{ dragging: drag }"
        @pointermove="move"
        @pointerup="drop"
        @pointercancel="drop"
        @lostpointercapture="drop"
      >
        <TransitionGroup tag="ul" name="shift">
          <li
            v-for="(index, place) in form.order"
            :key="index"
            :class="{ held: drag && drag.index === index }"
            tabindex="0"
            :aria-label="`${place + 1}. ${nameOf(index)}`"
            @pointerdown="grab(index, $event)"
            @keydown.left.prevent="shift(place, -1, $event)"
            @keydown.right.prevent="shift(place, 1, $event)"
          >
            <SeatFace :player="players[index]" :name="nameOf(index)" />
          </li>
        </TransitionGroup>
        <SeatFace
          v-if="drag"
          class="carried"
          :style="{ left: `${drag.x}px`, top: `${drag.y}px` }"
          :player="players[drag.index]"
          :name="nameOf(drag.index)"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { ui } from "../ui.js";
import { clamp } from "../layout.js";
import { seatName } from "../seats.js";
import { PACE, SORTS, sortSeats } from "../finale.js";
import RangeSlider from "./RangeSlider.vue";
import SeatFace from "./SeatFace.vue";
import Token from "./Token.vue";

export default {
  components: { RangeSlider, SeatFace, Token },
  data() {
    return { PACE, SORTS, form: ui.dialog.form, faces: {}, drag: null };
  },
  computed: {
    ...mapState(["roles"]),
    ...mapState("players", ["players"]),
  },
  created() {
    this.faces = {
      good: this.faceOf("townsfolk", "Good"),
      evil: this.faceOf("demon", "Evil"),
    };
  },
  mounted() {
    this.$refs.sides.querySelector(".active").focus();
  },
  methods: {
    faceOf(team, name) {
      const choices = [...this.roles.values()].filter(
        (role) => role.team === team,
      );
      const role = choices[Math.floor(Math.random() * choices.length)] || {};
      return { id: role.id, image: role.image, imageAlt: role.imageAlt, name };
    },
    nameOf(index) {
      return seatName(this.players[index], index);
    },
    sort(sort) {
      this.form.sort = sort;
      this.form.order = sortSeats(this.players, sort);
    },
    flip(place) {
      const sort = [...this.form.sort];
      sort[place] = SORTS[sort[place]].opposite;
      this.sort(sort);
    },
    swap() {
      this.sort([...this.form.sort].reverse());
    },
    put(from, to) {
      const order = [...this.form.order];
      order.splice(to, 0, ...order.splice(from, 1));
      this.form.order = order;
    },
    shift(place, step, { currentTarget }) {
      const to = place + step;
      if (to < 0 || to >= this.form.order.length) return;
      this.put(place, to);
      this.$nextTick(() => currentTarget.focus());
    },
    grab(index, { button, pointerId, clientX, clientY, currentTarget }) {
      if (button || this.drag) return;
      const { box } = this.$refs;
      const origin = box.getBoundingClientRect();
      const places = [...currentTarget.parentElement.children].map((item) => ({
        x: item.offsetLeft,
        y: item.offsetTop,
      }));
      const { offsetWidth: width, offsetHeight: height } = currentTarget;
      const { x, y } = places[this.form.order.indexOf(index)];
      box.setPointerCapture(pointerId);
      this.drag = {
        index,
        pointerId,
        places,
        x,
        y,
        from: { x: clientX - origin.left - x, y: clientY - origin.top - y },
        room: { x: box.clientWidth - width, y: box.clientHeight - height },
      };
    },
    move({ pointerId, clientX, clientY }) {
      const { drag } = this;
      if (!drag || drag.pointerId !== pointerId) return;
      const origin = this.$refs.box.getBoundingClientRect();
      drag.x = clamp(clientX - origin.left - drag.from.x, 0, drag.room.x);
      drag.y = clamp(clientY - origin.top - drag.from.y, 0, drag.room.y);
      const away = drag.places.map(({ x, y }) =>
        Math.hypot(x - drag.x, y - drag.y),
      );
      const to = away.indexOf(Math.min(...away));
      const from = this.form.order.indexOf(drag.index);
      if (to !== from) this.put(from, to);
    },
    drop({ pointerId }) {
      if (this.drag && this.drag.pointerId === pointerId) this.drag = null;
    },
  },
};
</script>

<style lang="scss">
.winner-form {
  --face: 54px;
  display: grid;
  gap: 14px;
  min-width: 0;

  .sides {
    display: flex;
    justify-content: center;
    gap: 28px;
  }

  .side {
    --glow: #3d7bff;
    position: relative;
    flex: none;
    width: 112px;
    height: 112px;
    padding: 0;
    color: inherit;
    background: none;
    border: 0;
    border-radius: 50%;
    outline: none;
    cursor: pointer;
    transition:
      opacity 150ms,
      filter 150ms,
      transform 150ms,
      box-shadow 150ms;
    &.evil {
      --glow: #e02020;
    }
    &:not(.active) {
      opacity: 0.5;
      filter: grayscale(0.85);
      transform: scale(0.88);
      &:hover {
        opacity: 0.8;
      }
    }
    &.active {
      box-shadow:
        0 0 0 3px var(--glow),
        0 0 22px 4px var(--glow);
    }
    &:focus-visible {
      outline: 2px solid white;
      outline-offset: 5px;
    }
  }

  .token {
    height: 100%;
    position: relative;
  }

  .pace {
    display: flex;
    align-items: center;
    gap: 12px;
    span {
      flex: none;
    }
    output {
      flex: none;
      min-width: 3em;
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
  }

  .order {
    min-width: 0;
  }

  .sort {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    margin-bottom: 8px;
    .btn {
      flex: 1 1 0;
      min-width: 0;
      padding: 5px 10px;
      font-size: 0.9em;
      white-space: nowrap;
    }
    b {
      color: rgba(255, 255, 255, 0.5);
      font-weight: normal;
    }
  }

  .box {
    position: relative;
    padding: 10px 8px 8px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 8px;
    &.dragging,
    &.dragging li {
      cursor: grabbing;
    }
  }

  ul {
    display: grid;
    grid-template-columns: repeat(
      auto-fill,
      minmax(calc(var(--face) + 8px), 1fr)
    );
    gap: 8px 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    justify-content: center;
    min-width: 0;
    border-radius: 8px;
    outline: none;
    cursor: grab;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    &.held {
      opacity: 0.25;
    }
    &:focus-visible {
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.55);
    }
  }

  .carried {
    position: absolute;
    z-index: 2;
    pointer-events: none;
    filter: drop-shadow(0 8px 10px rgba(0, 0, 0, 0.7));
  }

  .shift-move {
    transition: transform 180ms ease-out;
  }
}

@media (max-height: 499.98px) {
  .winner-form {
    --face: 46px;
    grid-template-columns: 230px 1fr;
    gap: 10px 18px;
    align-items: center;
    .sides {
      gap: 14px;
    }
    .side {
      width: 92px;
      height: 92px;
    }
    .pace {
      grid-column: 1;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 0 12px;
      .slider {
        order: 1;
        flex: 1 0 100%;
      }
    }
    .order {
      grid-area: 1 / 2 / 3 / 3;
    }
    ul {
      gap: 4px 2px;
    }
  }
}
</style>
