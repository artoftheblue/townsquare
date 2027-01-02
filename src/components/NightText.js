import { h } from "vue";

const NightText = ({ text }) =>
  h(
    "div",
    text.split(/(\*[^*]+\*|:reminder:)/).map((part) => {
      if (part === ":reminder:") return h("i", { class: "reminder-token" });
      return /^\*.+\*$/.test(part) ? h("b", part.slice(1, -1)) : part;
    }),
  );
NightText.props = ["text"];

export default NightText;
