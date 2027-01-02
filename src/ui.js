import { markRaw, reactive, watch } from "vue";

export const ui = reactive({
  dialog: null,
  toasts: [],
  timerPanel: false,
  timerCentre: !!localStorage.getItem("timerCentre"),
  notesPanel: false,
  countsPanel: false,
  compose: null,
  reveal: null,
  finale: null,
  sent: "",
});

export const isTouch = () => window.matchMedia("(hover: none)").matches;

let nextId = 0;

function open(dialog) {
  if (ui.dialog) ui.dialog.resolve(dialog.input ? null : false);
  return new Promise((resolve) => {
    ui.dialog = { ...dialog, id: ++nextId, resolve };
  });
}

export function closeDialog(result) {
  const dialog = ui.dialog;
  if (!dialog) return;
  ui.dialog = null;
  dialog.resolve(result);
}

export function answerDialog(key, result) {
  if (ui.dialog && ui.dialog.key === key) closeDialog(result);
}

export const noDialog = () =>
  new Promise((resolve) => {
    if (!ui.dialog) {
      resolve();
      return;
    }
    const stop = watch(
      () => ui.dialog,
      (dialog) => {
        if (dialog) return;
        stop();
        resolve();
      },
    );
  });

export const askText = (title, options = {}) =>
  open({
    title,
    input: true,
    value: "",
    confirm: "OK",
    cancel: "Cancel",
    ...options,
  });

export const askForm = (title, body, form, options = {}) =>
  open({
    title,
    body: markRaw(body),
    form,
    confirm: "OK",
    cancel: "Cancel",
    ...options,
  });

export const askConfirm = (title, options = {}) =>
  open({ title, confirm: "Yes", cancel: "Cancel", ...options });

export const tell = (title, options = {}) =>
  open({ title, confirm: "OK", ...options });

export function toast(text, options = {}) {
  const item = { id: ++nextId, text, kind: options.kind || "info" };
  const same = ui.toasts.findIndex((other) => other.text === text);
  if (same >= 0) ui.toasts.splice(same, 1);
  ui.toasts.push(item);
  setTimeout(() => {
    const index = ui.toasts.indexOf(item);
    if (index >= 0) ui.toasts.splice(index, 1);
  }, options.duration || 3500);
}
