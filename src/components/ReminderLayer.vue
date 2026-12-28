<template>
  <div class="reminder-layer" :style="{ '--reminder': `${layout.reminder}px` }">
    <TransitionGroup name="reminder">
      <div
        v-for="item in items"
        :key="item.key"
        class="reminder"
        :class="[
          item.reminder.role,
          {
            dragged: drag && drag.moved && drag.key === item.key,
            open: open === item.key,
          },
        ]"
        :style="placeOf(item)"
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
        <span class="text">{{ item.reminder.name }}</span>
        <button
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
import {
  isOnSeat,
  nearestSeat,
  placeReminders,
  reminderId,
  toPin,
  town,
} from "../layout.js";

const THRESHOLD = 6;

export default {
  props: {
    layout: { type: Object, required: true },
    blocked: { type: Array, required: true },
  },
  data() {
    return { drag: null, open: null };
  },
  computed: {
    ...mapState(["grimoire"]),
    ...mapState("players", ["players"]),
    items() {
      return this.players
        .slice(0, this.layout.seats.length)
        .flatMap((player, seat) =>
          (player.reminders || []).map((reminder, index) => ({
            key:
              reminder.id ||
              `${seat} ${reminder.role} ${reminder.name} ${index}`,
            order: reminder.order || 0,
            pin: reminder.pin,
            reminder,
            player,
            seat,
          })),
        );
    },
    places() {
      return placeReminders(this.layout, this.items, this.blocked);
    },
  },
  watch: {
    open(open) {
      const action = open ? "addEventListener" : "removeEventListener";
      document[action]("pointerdown", this.closeOnOutside, true);
    },
    "grimoire.isPublic"() {
      this.stop();
      this.open = null;
    },
  },
  beforeUnmount() {
    this.stop();
    document.removeEventListener("pointerdown", this.closeOnOutside, true);
  },
  methods: {
    placeOf(item) {
      const { drag } = this;
      const { x, y } =
        drag && drag.moved && drag.key === item.key
          ? drag
          : this.places.get(item.key);
      return { left: `${x}px`, top: `${y}px` };
    },
    imageOf({ image, imageAlt, role }) {
      return image && this.grimoire.isImageOptIn
        ? image
        : this.$iconUrl(imageAlt || role);
    },
    closeOnOutside({ target }) {
      if (!target.closest(".reminder-layer .reminder.open")) this.open = null;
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
      if (!drag.moved) {
        const away = Math.hypot(clientX - drag.start.x, clientY - drag.start.y);
        if (away < THRESHOLD) return;
        drag.moved = true;
        this.open = null;
      }
      const half = layout.reminder / 2;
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
        this.open = this.open === drag.key ? null : drag.key;
      }
      this.stop();
    },
    stop() {
      this.drag = null;
      town.target = -1;
    },
    drop({ item, x, y }) {
      const { layout, players } = this;
      const seat = nearestSeat(layout, { x, y });
      const to = players[seat];
      const from = item.player;
      if (!to || !players.includes(from)) return;
      const reminder = {
        ...item.reminder,
        id: item.reminder.id || reminderId(),
        order: to === from ? item.order : reminderId(),
        pin: isOnSeat(layout, seat, { x, y })
          ? undefined
          : toPin(layout, seat, { x, y }),
      };
      if (to === from) {
        this.update(
          from,
          from.reminders.map((other) =>
            other === item.reminder ? reminder : other,
          ),
        );
      } else {
        this.update(
          from,
          from.reminders.filter((other) => other !== item.reminder),
        );
        this.update(to, [...(to.reminders || []), reminder]);
      }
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
  z-index: 22;
  pointer-events: none;
}

.reminder {
  position: absolute;
  width: var(--reminder);
  height: var(--reminder);
  margin: calc(var(--reminder) / -2) 0 0 calc(var(--reminder) / -2);
  border-radius: 50%;
  border: 2px solid black;
  background: url("../assets/reminder.png") center center;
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

  &.dragged {
    z-index: 3;
    cursor: grabbing;
    transform: scale(1.2);
    box-shadow: 0 10px 22px rgba(0, 0, 0, 0.7);
    transition: transform 160ms ease-out;
  }

  &.open {
    z-index: 2;
    transform: scale(1.7);
  }

  &:hover {
    z-index: 1;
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

.reminder.custom {
  .icon {
    display: none;
  }
  .text {
    inset: 4%;
    display: flex;
    align-items: center;
    justify-content: center;
    word-break: break-word;
    overflow: hidden;
    border-radius: 50%;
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
