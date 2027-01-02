import { createStore } from "vuex";
import notes from "./notes";
import persistence from "./persistence";
import socket from "./socket";
import players from "./modules/players";
import session from "./modules/session";
import { clamp, LIST_ZOOM, ZOOM } from "../layout.js";
import { iconUrl } from "../assets.js";
import editionJSON from "../editions.json";
import rolesJSON from "../roles.json";
import nightJSON from "../nightsheet.json";
import jinxesJSON from "../jinxes.json";

// helper functions
const clean = (id) => id.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");

const getRolesByEdition = (edition = editionJSON[0]) => {
  return new Map(
    edition.roles
      .map((id) => rolesJSONbyId.get(id))
      .filter(Boolean)
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => [role.id, role]),
  );
};

const isNpc = ({ team }) => team === "fabled" || team === "loric";

const getNpcs = () => {
  return new Map(
    rolesFormatted
      .filter(isNpc)
      .sort((a, b) => b.team.localeCompare(a.team))
      .map((role) => [role.id, role]),
  );
};

const firstNightOrder = nightJSON.firstNight;
const getFirstNightOrder = (id) => {
  // -1 will be raised to 0, others will be 1 or greater.
  return firstNightOrder.indexOf(clean(id)) + 1;
};

const otherNightOrder = nightJSON.otherNight;
const getOtherNightOrder = (id) => {
  // -1 will be raised to 0, others will be 1 or greater.
  return otherNightOrder.indexOf(clean(id)) + 1;
};

const rolesFormatted = rolesJSON.map((role) => {
  role.firstNight = getFirstNightOrder(role.id);
  role.otherNight = getOtherNightOrder(role.id);
  return role;
});

const getTravellersNotInEdition = (edition = editionJSON[0]) => {
  return new Map(
    rolesFormatted
      .filter((r) => r.team === "traveller" && !edition.roles.includes(r.id))
      .map((role) => [role.id, role]),
  );
};

const set =
  (key) =>
  ({ grimoire }, val) => {
    grimoire[key] = val;
  };

const toggle =
  (key) =>
  ({ grimoire }, val) => {
    if (val === true || val === false) {
      grimoire[key] = val;
    } else {
      grimoire[key] = !grimoire[key];
    }
  };

// global data maps
const editionJSONbyId = new Map(
  editionJSON.map((edition) => [edition.id, edition]),
);
const rolesJSONbyId = new Map(rolesFormatted.map((role) => [role.id, role]));

// jinxes
let jinxes = {};
try {
  jinxes = new Map(
    jinxesJSON.map(({ id, jinx }) => [
      clean(id),
      new Map(jinx.map(({ id, reason }) => [clean(id), reason])),
    ]),
  );
} catch (e) {
  console.error("couldn't load jinxes", e);
}

// base definition for custom roles
const customRole = {
  id: "",
  name: "",
  image: "",
  ability: "",
  edition: "custom",
  firstNight: 0,
  firstNightReminder: "",
  otherNight: 0,
  otherNightReminder: "",
  reminders: [],
  remindersGlobal: [],
  setup: false,
  team: "townsfolk",
  isCustom: true,
  jinxes: [],
};

export default createStore({
  modules: {
    players,
    session,
  },
  state: {
    grimoire: {
      isNight: false,
      isNightOrder: true,
      isPublic: false,
      isMenuOpen: false,
      isStatic: false,
      isMuted: false,
      hasBanners: false,
      isImageOptIn: false,
      zoom: 0,
      listZoom: 100,
      background: "",
    },
    modals: {
      edition: false,
      npc: false,
      nightOrder: false,
      reference: false,
      reminder: false,
      role: false,
      roles: false,
      shortcuts: false,
      versions: false,
      voteHistory: false,
    },
    edition: editionJSONbyId.get("tb"),
    roles: getRolesByEdition(),
    npcs: [],
    bluffs: [{}, {}, {}],
    otherTravellers: getTravellersNotInEdition(),
    otherNpcs: getNpcs(),
    jinxes,
  },
  getters: {
    showNightOrder: ({ grimoire, session }) =>
      grimoire.isNightOrder && !session.isSpectator,
    /**
     * Return all custom roles, with default values and non-essential data stripped.
     * Role object keys will be replaced with a numerical index to conserve bandwidth.
     * @param roles
     * @param npcs
     * @returns {[]}
     */
    customRolesStripped: ({ roles, npcs }) => {
      const customRoles = [];
      const customKeys = Object.keys(customRole);
      new Map([...roles, ...npcs.map((npc) => [npc.id, npc])]).forEach(
        (role) => {
          if (!role.isCustom) {
            customRoles.push({ id: role.id });
          } else {
            const strippedRole = {};
            for (let prop in role) {
              const value =
                role[prop] instanceof Map
                  ? [...role[prop]].map(([id, reason]) => ({ id, reason }))
                  : role[prop];
              if (customKeys.includes(prop) && value !== customRole[prop]) {
                strippedRole[customKeys.indexOf(prop)] = value;
              }
            }
            customRoles.push(strippedRole);
          }
        },
      );
      return customRoles;
    },
    getImage:
      ({ grimoire }) =>
      (role, alignmentIndex = 0) => {
        if (role.image && grimoire.isImageOptIn) {
          return Array.isArray(role.image)
            ? role.image[alignmentIndex] || role.image[0]
            : role.image;
        }
        return iconUrl(role.imageAlt || role.id);
      },
    nightPosition:
      ({ edition, roles, otherTravellers }) =>
      (role, night) => {
        const order = edition[night];
        const usual = role[night] || 0;
        if (!order) {
          const other = night === "firstNight" ? "otherNight" : "firstNight";
          const isKnown =
            isNpc(role) || roles.has(role.id) || otherTravellers.has(role.id);
          return edition[other] && !isKnown ? 0 : usual;
        }
        const place = order.indexOf(role.id) + 1;
        if (place) return place;
        const dusk = order.indexOf("dusk") + 1;
        if (isNpc(role)) return usual && dusk + 0.1;
        return otherTravellers.has(role.id) && usual ? dusk + 0.2 : 0;
      },
    nightMark:
      ({ edition }) =>
      (id, night) => {
        const order =
          edition[night] ||
          (night === "firstNight" ? firstNightOrder : otherNightOrder);
        return order.indexOf(id) + 1;
      },
    clean: () => (id) => clean(id),
    rolesJSONbyId: () => rolesJSONbyId,
  },
  mutations: {
    setZoom({ grimoire }, zoom) {
      grimoire.zoom = clamp(Number(zoom) || 0, ZOOM.min, ZOOM.max);
    },
    setListZoom({ grimoire }, zoom) {
      const { min, max } = LIST_ZOOM;
      grimoire.listZoom = clamp(Number(zoom) || 100, min, max);
    },
    setBackground: set("background"),
    toggleMuted: toggle("isMuted"),
    toggleBanners: toggle("hasBanners"),
    toggleMenu: toggle("isMenuOpen"),
    toggleNightOrder: toggle("isNightOrder"),
    toggleStatic: toggle("isStatic"),
    toggleNight({ grimoire, players }, val) {
      const wasNight = grimoire.isNight;
      grimoire.isNight = typeof val === "boolean" ? val : !wasNight;
      if (grimoire.isNight === wasNight) return;
      players.players.forEach((player) => {
        player.hasResponded = {};
      });
    },
    toggleGrimoire: toggle("isPublic"),
    toggleImageOptIn: toggle("isImageOptIn"),
    toggleModal({ modals }, name) {
      if (name) {
        modals[name] = !modals[name];
      }
      for (let modal in modals) {
        if (modal === name) continue;
        modals[modal] = false;
      }
    },
    /**
     * Store custom roles
     * @param state
     * @param roles Array of role IDs or full role definitions
     */
    setCustomRoles(state, roles) {
      const processedRoles = roles
        // replace numerical role object keys with matching key names
        .map((role) => {
          if (role[0]) {
            const customKeys = Object.keys(customRole);
            const mappedRole = {};
            for (let prop in role) {
              if (customKeys[prop]) {
                mappedRole[customKeys[prop]] = role[prop];
              }
            }
            return mappedRole;
          } else {
            return role;
          }
        })
        // clean up role.id and role.team
        .map((role) => {
          role.id = clean(role.id);
          if (role.team === "traveler") {
            role.team = "traveller";
          }
          return role;
        })
        // map existing roles to base definition or pre-populate custom roles to ensure all properties
        .map(
          (role) =>
            rolesJSONbyId.get(role.id) ||
            state.roles.get(role.id) ||
            Object.assign({}, customRole, role),
        )
        // default empty icons and placeholders, clean up firstNight / otherNight
        .map((role) => {
          if (rolesJSONbyId.get(role.id)) return role;
          role.imageAlt = // map team to generic icon
            {
              townsfolk: "good",
              outsider: "outsider",
              minion: "minion",
              demon: "evil",
              fabled: "fabled",
              loric: "loric",
            }[role.team] || "custom";
          role.firstNight = Math.abs(role.firstNight);
          role.otherNight = Math.abs(role.otherNight);
          if (role.jinxes && role.jinxes.length) {
            role.jinxes = new Map(
              role.jinxes.map(({ id, reason }) => [clean(id), reason]),
            );
          }
          return role;
        })
        // filter out roles that don't match an existing role and also don't have name/ability/team
        .filter((role) => role.name && role.ability && role.team)
        // sort by team
        .sort((a, b) => b.team.localeCompare(a.team));
      // convert to Map without NPCs and set roles
      state.roles = new Map(
        processedRoles
          .filter((role) => !isNpc(role))
          .map((role) => [role.id, role]),
      );
      // update NPCS to include custom NPCs from this script
      state.otherNpcs = new Map([
        ...processedRoles.filter(isNpc).map((r) => [r.id, r]),
        ...state.otherNpcs,
      ]);
      // update extraTravellers map to only show travellers not in this script
      state.otherTravellers = new Map(
        rolesFormatted
          .filter(
            (r) =>
              r.team === "traveller" &&
              !processedRoles.some((i) => i.id === r.id),
          )
          .map((role) => [role.id, role]),
      );
      // check for NPCs and set those, if present
      processedRoles.forEach((role) => {
        if (
          state.otherNpcs.has(role.id || role) &&
          !state.npcs.some((npc) => npc.id === role.id)
        ) {
          state.npcs.push(state.otherNpcs.get(role.id || role));
        }
      });
      if (
        processedRoles.some((role) =>
          [
            ...(state.jinxes.get(role.id) || new Map()).keys(),
            ...new Map(role.jinxes).keys(),
          ].some((second) => processedRoles.some(({ id }) => id === second)),
        ) &&
        !state.npcs.some((npc) => npc.id === "djinn")
      ) {
        state.npcs.push(state.otherNpcs.get("djinn"));
      }
      if (
        processedRoles.some((role) => role.isCustom) &&
        !state.npcs.some((npc) => npc.id === "bootlegger")
      ) {
        state.npcs.push(state.otherNpcs.get("bootlegger"));
      }
    },
    setBluff(state, { index, role } = {}) {
      if (index !== undefined) {
        state.bluffs.splice(index, 1, role);
      } else {
        state.bluffs = [{}, {}, {}];
      }
    },
    setNpcs(state, { index, npcs } = {}) {
      if (index !== undefined) {
        state.npcs.splice(index, 1);
      } else if (npcs) {
        if (!Array.isArray(npcs)) {
          state.npcs.push(npcs);
        } else {
          state.npcs = npcs;
        }
      } else {
        state.npcs = [];
      }
    },
    setEdition(state, edition) {
      if (editionJSONbyId.has(edition.id)) {
        state.edition = editionJSONbyId.get(edition.id);
        state.roles = getRolesByEdition(state.edition);
        state.otherTravellers = getTravellersNotInEdition(state.edition);
      } else {
        state.edition = edition;
      }

      if (
        edition.bootlegger &&
        !state.npcs.some((npc) => npc.id === "bootlegger")
      ) {
        state.npcs.push(state.otherNpcs.get("bootlegger"));
      }

      state.modals.edition = false;
    },
  },
  plugins: [persistence, notes, socket],
});
