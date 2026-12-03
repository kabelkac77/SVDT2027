"use client";

import { useSyncExternalStore } from "react";

const storageKey = "svdt-color-theme";
const themes = [
  ["light", "Světlý"],
  ["dark", "Tmavý"],
] as const;

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset.theme,
    () => undefined,
  );
  return (
    <div role="group" aria-label="Barevný režim" className="theme-switch">
      {themes.map(([value, label]) => (
        <button
          key={value}
          type="button"
          data-scheme={value}
          aria-pressed={theme === value}
          onClick={() => {
            const root = document.documentElement;
            root.dataset.theme = value;
            root.dataset.themeChoice = value;
            try {
              localStorage.setItem(storageKey, value);
            } catch {
              // The current page still uses the selected theme.
            }
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
