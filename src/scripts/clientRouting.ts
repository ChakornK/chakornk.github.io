import { savePos as saveScrollPos, restorePos, getSavedPos } from "./keepScrollPos";
import { registerStickyHeader, updateHeader } from "./projects/stickyHeader";

const cache = new Map<string, string>();
const supportsVT = !!document.startViewTransition;

const ENTRY_TRANSITION_PARTS = {
  project: ["bg", "img", "title", "desc", "links", "chips"],
  writing: ["bg", "title", "desc"],
} as const;

type Entry = {
  kind: keyof typeof ENTRY_TRANSITION_PARTS;
  id: string;
};

const getEntryFromUrl = (url: string): Entry | null => {
  const path = new URL(url, location.origin).pathname;
  const match = path.match(/^\/(projects|writings)\/([^/]+)\/?$/);
  if (!match) return null;
  return { kind: match[1] === "projects" ? "project" : "writing", id: match[2] };
};

const applyTransitionNames = (entry: Entry): void => {
  const entryId = CSS.escape(entry.id);
  for (const part of ENTRY_TRANSITION_PARTS[entry.kind]) {
    const transitionName = `${entry.kind}-${part}`;
    const element = document.querySelector(`[data-${transitionName}="${entryId}"]`);
    if (!element) continue;
    (element as HTMLElement).style.viewTransitionName = transitionName;
  }

  if (entry.kind !== "project") return;

  const awardChips = document.querySelectorAll(`[data-chip-award^="${entryId}-"]`);
  awardChips.forEach((el, index) => {
    (el as HTMLElement).style.viewTransitionName = `chip-award-${index}`;
  });

  const skillChips = document.querySelectorAll(`[data-chip-skill^="${entryId}-"]`);
  skillChips.forEach((el, index) => {
    (el as HTMLElement).style.viewTransitionName = `chip-skill-${index}`;
  });
};

const clearTransitionNames = (): void => {
  for (const [kind, parts] of Object.entries(ENTRY_TRANSITION_PARTS)) {
    for (const part of parts) {
      const elements = document.querySelectorAll(`[data-${kind}-${part}]`);
      elements.forEach((el) => {
        (el as HTMLElement).style.viewTransitionName = "";
      });
    }
  }

  const allChips = document.querySelectorAll("[data-chip-award], [data-chip-skill]");
  allChips.forEach((el) => {
    (el as HTMLElement).style.viewTransitionName = "";
  });
};

const fetchDoc = async (url: string): Promise<string> => {
  if (cache.has(url)) return cache.get(url)!;

  const response = await fetch(url);
  const html = await response.text();

  cache.set(url, html);
  return html;
};

let previousUrl = location.href;
let isNavigating = false;
const swap = async (url: string, push = true): Promise<void> => {
  if (isNavigating) return;
  isNavigating = true;
  document.dispatchEvent(new Event("nav:before-nav"));
  saveScrollPos(new URL(previousUrl, location.origin).pathname);

  const currentEntry = getEntryFromUrl(previousUrl);
  const targetEntry = getEntryFromUrl(url);
  const isEntryNavigation = currentEntry !== null || targetEntry !== null;

  const html = await fetchDoc(url);
  const doc = new DOMParser().parseFromString(html, "text/html");

  const targetPathname = new URL(url, location.origin).pathname;

  const doSwap = (): void => {
    document.title = doc.title;
    const oldMain = document.querySelector("main");
    const newMain = doc.querySelector("main");
    if (!oldMain || !newMain) {
      location.href = url;
      return;
    }
    updateHeader(doc, getSavedPos(targetPathname));
    oldMain.replaceWith(newMain);

    const oldNav = document.getElementById("nav-items");
    const newNav = doc.getElementById("nav-items");
    if (oldNav && newNav) oldNav.replaceWith(newNav);

    history[push ? "pushState" : "replaceState"]({}, "", url);
  };

  if (!supportsVT || !isEntryNavigation) {
    doSwap();
    restorePos();
    clearTransitionNames();
    document.dispatchEvent(new Event("nav:page-load"));
    isNavigating = false;
    return;
  }

  const activeEntry = targetEntry ?? (
    currentEntry && doc.querySelector(`[data-${currentEntry.kind}-title="${CSS.escape(currentEntry.id)}"]`)
      ? currentEntry
      : null
  );
  if (activeEntry) applyTransitionNames(activeEntry);

  const vt = document.startViewTransition(() => {
    doSwap();
    restorePos(targetPathname);
    if (activeEntry) {
      applyTransitionNames(activeEntry);
      registerStickyHeader(document);
    }
  });
  vt.ready.then(() => {
    if (targetEntry?.kind === "project") {
      document.getElementById("entry-content")?.classList.add("fade-in");
    }
  });
  vt.finished.then(() => {
    clearTransitionNames();
    document.dispatchEvent(new Event("nav:page-load"));
    isNavigating = false;
  });
};

document.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest("a");
  if (!a || a.target || a.hasAttribute("download")) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  e.preventDefault();
  swap(url.href);
  previousUrl = url.href;
});

window.addEventListener("popstate", () => {
  swap(location.href, false);
  previousUrl = location.href;
});

const prefetchHandler = (e: MouseEvent | TouchEvent) => {
  const a = (e.target as HTMLElement).closest("a");
  if (a && !a.target && a.href && a.origin === location.origin) fetchDoc(a.href);
};
document.addEventListener("mouseover", prefetchHandler);
document.addEventListener("touchstart", prefetchHandler);
