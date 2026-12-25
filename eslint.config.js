import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import prettier from "eslint-config-prettier";
import globals from "globals";

export default [
  { ignores: ["dist/", "public/", "**/node_modules/"] },
  js.configs.recommended,
  ...vue.configs["flat/recommended"],
  prettier,
  {
    languageOptions: { globals: globals.browser },
    rules: {
      "vue/multi-word-component-names": "off",
      "vue/order-in-components": "off",
      "vue/no-v-html": "off",
    },
  },
  {
    files: ["server/**/*.js"],
    languageOptions: { sourceType: "commonjs", globals: globals.node },
  },
  {
    files: ["*.config.js"],
    languageOptions: { globals: globals.node },
  },
];
