<template>
  <div
    class="reminder-layer"
    :style="{
      '--reminder': `${layout.reminder}px`,
      '--fan': layout.fan / layout.reminder,
    }"
  >
    <div
      v-if="opened >= 0 && !drag"
      class="hold"
      :style="holdStyle"
      @pointerenter="enter(opened, $event)"
      @pointerleave="leave"
    ></div>
    <TransitionGroup name="reminder">
      <div
        v-for="item in items"
        :key="item.key"
        class="reminder"
        :class="[
          item.reminder.role,
          {
            dragged: drag && drag.moved && drag.key === item.key,
            fanned: opened === item.seat,
            under: places.get(item.key).isUnder,
            raised: hovered === item.seat,
            open: open === item.key,
          },
        ]"
        :style="placeOf(item)"
        @pointerenter="enter(item.seat, $event)"
        @pointerleave="leave"
        @pointerdown="grab(item, $event)"
        @pointermove="move"
        @pointerup="release"
        @pointercancel="stop"
        @contextmenu.prevent
      >
        <span
          class="icon"
          :style="{ backgroundImage: `url(${imageOf(item.reminder)})` }"
        ></span>
        <span
          v-if="item.reminder.role === 'custom'"
          class="text"
          :style="{ '--size': fitCircle(item.reminder.name).size }"
        >
          <span
            v-for="(line, index) in fitCircle(item.reminder.name).lines"
            :key="index"
            >{{ line }}</span
          >
        </span>
        <span v-else class="text">{{ item.reminder.name }}</span>
        <button
          v-if="!session.isWatching"
          class="remove"
          :aria-label="`Remove ${item.reminder.name}`"
          @pointerdown.stop
          @click.stop="remove(item)"
        >
          <font-awesome-icon icon="xmark" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<script>
import { mapState } from "vuex";
import { fitCircle } from "../fit.js";
import { fanOut, nearestSeat, pileUp, reminderId, town } from "../layout.js";

const THRESHOLD = 6;
const LINGER = 220;

export default {
  props: {
    layout: { type: Object, required: true },
    blocked: { type: Array, required: true },
    corners: { type: Array, required: true },
    hovered: { type: Number, default: -1 },
  },
  data() {
    return { drag: null, open: null, opened: -1, leaving: null };
  },
  computed: {
    ...mapState(["grimoire", "session"]),
    ...mapState("players", ["players"]),
    items() {
      return this.players
        .slice(0, this.layout.seats.length)
        .flatMap((player, seat) =>
          (player.reminders || [])
            .map((reminder, index) => ({
              key:
                reminder.id ||
                `${seat} ${reminder.role} ${reminder.name} ${index}`,
              order: reminder.order || 0,
              reminder,
              player,
              seat,
            }))
            .sort((a, b) => a.order - b.order),
        );
    },
    places() {
      const places = new Map();
      this.corners.forEach((corner, seat) => {
        const pile = this.items.filter((item) => item.seat === seat);
        if (!pile.length) return;
        const isOpen = seat === this.opened;
        const spots = isOpen
          ? fanOut(this.layout, seat, corner, pile.length, this.blocked)
          : pileUp(corner, pile.length);
        pile.forEach((item, index) =>
          places.set(item.key, {
            ...spots[index],
            isUnder: !isOpen && index < pile.length - 1,
          }),
        );
      });
      return places;
    },
    holdStyle() {
      const { top, bottom } = this.corners[this.opened];
      const size =
        this.layout.reminder + Math.hypot(bottom.x - top.x, bottom.y - top.y);
      return {
        left: `${(top.x + bottom.x) / 2}px`,
        top: `${(top.y + bottom.y) / 2}px`,
        width: `${size}px`,
        height: `${size}px`,
      };
    },
  },
  watch: {
    opened(seat) {
      const action = seat < 0 ? "removeEventListener" : "addEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
    },
    "grimoire.isPublic"() {
      this.stop();
      this.close();
    },
    "players.length"() {
      this.close();
    },
  },
  beforeUnmount() {
    this.stop();
    clearTimeout(this.leaving);
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
  },
  methods: {
    fitCircle,
    placeOf(item) {
      const { drag } = this;
      const { x, y } =
        drag && drag.moved && drag.key === item.key
          ? drag
          : this.places.get(item.key);
      return { left: `${x}px`, top: `${y}px` };
    },
    imageOf(reminder) {
      return this.$store.getters.getImage({ ...reminder, id: reminder.role });
    },
    closeOnOutside({ target }) {
      if (!target.closest(".reminder-layer .reminder")) this.close();
    },
    close() {
      clearTimeout(this.leaving);
      this.opened = -1;
      this.open = null;
    },
    enter(seat, { pointerType }) {
      if (pointerType !== "mouse" || this.drag) return;
      clearTimeout(this.leaving);
      this.opened = seat;
    },
    leave({ pointerType }) {
      if (pointerType !== "mouse" || this.drag) return;
      clearTimeout(this.leaving);
      this.leaving = setTimeout(this.close, LINGER);
    },
    tap({ key, seat }) {
      const isAlone =
        this.items.filter((item) => item.seat === seat).length < 2;
      if (this.opened !== seat) {
        this.opened = seat;
        this.open = isAlone ? key : null;
      } else if (isAlone) {
        this.close();
      } else {
        this.open = this.open === key ? null : key;
      }
    },
    grab(item, event) {
      if (event.button || this.drag) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const { x, y } = this.places.get(item.key);
      this.drag = {
        item,
        key: item.key,
        pointer: event.pointerId,
        from: { x: event.clientX - x, y: event.clientY - y },
        start: { x: event.clientX, y: event.clientY },
        moved: false,
        x,
        y,
      };
    },
    move({ pointerId, clientX, clientY }) {
      const { drag, layout } = this;
      if (!drag || drag.pointer !== pointerId) return;
      if (this.session.isWatching) return;
      if (!drag.moved) {
        const away = Math.hypot(clientX - drag.start.x, clientY - drag.start.y);
        if (away < THRESHOLD) return;
        drag.moved = true;
        this.close();
      }
      const half = layout.fan / 2;
      drag.x = Math.max(
        half,
        Math.min(clientX - drag.from.x, layout.width - half),
      );
      drag.y = Math.max(
        half,
        Math.min(clientY - drag.from.y, layout.height - half),
      );
      town.target = nearestSeat(layout, drag);
    },
    release({ pointerId, pointerType }) {
      const { drag } = this;
      if (!drag || drag.pointer !== pointerId) return;
      if (drag.moved) {
        this.drop(drag);
      } else if (pointerType !== "mouse") {
        this.tap(drag.item);
      }
      this.stop();
    },
    stop() {
      this.drag = null;
      town.target = -1;
    },
    drop({ item, x, y }) {
      const { layout, players } = this;
      const to = players[nearestSeat(layout, { x, y })];
      const from = item.player;
      if (!to || !players.includes(from)) return;
      const { reminder } = item;
      const id = reminderId();
      const top = { ...reminder, id: reminder.id || id, order: id };
      const rest = from.reminders.filter((other) => other !== reminder);
      delete top.pin;
      if (to === from) {
        this.update(from, [...rest, top]);
        return;
      }
      this.update(from, rest);
      this.update(to, [...(to.reminders || []), top]);
    },
    remove({ player, reminder }) {
      this.open = null;
      this.update(
        player,
        player.reminders.filter((other) => other !== reminder),
      );
    },
    update(player, value) {
      this.$store.commit("players/update", {
        player,
        property: "reminders",
        value,
      });
    },
  },
};
</script>

<style scoped lang="scss">
.reminder-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.hold {
  position: absolute;
  z-index: 27;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  pointer-events: auto;
}

.reminder {
  position: absolute;
  z-index: 22;
  width: var(--reminder);
  height: var(--reminder);
  margin: calc(var(--reminder) / -2) 0 0 calc(var(--reminder) / -2);
  border-radius: 50%;
  border: 2px solid black;
  background: url("../assets/reminder.webp") center center;
  background-size: 100%;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  cursor: grab;
  transition:
    left 220ms ease-out,
    top 220ms ease-out,
    transform 160ms ease-out,
    opacity 160ms;

  &.raised {
    z-index: 26;
  }

  &.fanned {
    z-index: 28;
    transform: scale(var(--fan));
    &:before {
      content: "";
      position: absolute;
      inset: -12%;
      border-radius: 50%;
    }
    &:hover {
      z-index: 29;
    }
  }

  &.dragged {
    z-index: 30;
    cursor: grabbing;
    transform: scale(calc(var(--fan) * 1.1));
    box-shadow: 0 10px 22px rgba(0, 0, 0, 0.7);
    transition: transform 160ms ease-out;
  }

  &.open {
    z-index: 29;
    transform: scale(calc(var(--fan) * 1.2));
  }

  #townsquare.public & {
    opacity: 0;
    pointer-events: none;
  }
}

.icon {
  position: absolute;
  inset: 0 5% 10%;
  background-size: contain;
  background-position: center 0;
  background-repeat: no-repeat;
}

.text {
  position: absolute;
  left: -4%;
  right: -4%;
  bottom: 9%;
  color: black;
  font-size: max(8px, calc(var(--reminder) * 0.19));
  font-weight: bold;
  line-height: 0.92;
  text-align: center;
  text-shadow:
    0 1px 1px #f6dfbd,
    0 -1px 1px #f6dfbd,
    1px 0 1px #f6dfbd,
    -1px 0 1px #f6dfbd;
}

.under > .icon,
.under > .text {
  opacity: 0;
}
.icon,
.text {
  transition: opacity 160ms;
}

.reminder.custom {
  .icon {
    display: none;
  }
  .text {
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    font-size: calc(var(--reminder) * var(--size));
    line-height: 1;
    white-space: nowrap;
  }
}

.remove {
  position: absolute;
  top: -12%;
  right: -12%;
  width: 42%;
  height: 42%;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: calc(var(--reminder) * 0.24);
  color: white;
  border: 0;
  border-radius: 50%;
  background: var(--danger);
  box-shadow: 0 1px 5px rgba(0, 0, 0, 0.7);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transition: opacity 120ms;
  &:before {
    content: "";
    position: absolute;
    inset: -30%;
  }
  .open > & {
    opacity: 1;
    pointer-events: auto;
  }
  @media (hover: hover) {
    .reminder:hover:not(.dragged) > & {
      opacity: 1;
      pointer-events: auto;
    }
  }
}

.reminder-enter-from,
.reminder-leave-to {
  opacity: 0;
  transform: scale(0.4);
}
.reminder-leave-active {
  pointer-events: none;
}
</style>
