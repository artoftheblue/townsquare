import text from "../HISTORY.md?raw";

export const isHistoryShown = false;

function releaseOf(heading) {
  const [version, date, title] = heading.split(" | ");
  return { version, date, title, sections: [] };
}

function read() {
  const releases = [];
  for (const line of text.split(/\r?\n/)) {
    const release = releases.at(-1);
    if (line.startsWith("## ")) {
      releases.push(releaseOf(line.slice(3)));
    } else if (!release || !line) {
      continue;
    } else if (line.startsWith("### ")) {
      release.sections.push({ title: line.slice(4), notes: [] });
    } else if (line.startsWith("- ")) {
      release.sections.at(-1).notes.push(line.slice(2));
    }
  }
  return releases;
}

export const releases = Object.freeze(read());

export function dayOf(date, month = "long") {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month,
    year: "numeric",
    timeZone: "UTC",
  });
}
