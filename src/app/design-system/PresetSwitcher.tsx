"use client";

import { useState } from "react";

/** Sidebar colour presets for trying the shell. They only change the CSS variables for this page view. */
const PRESETS: Record<string, Record<string, string>> = {
  "Navy": {},
  "Deep green": {
    "--shell-bg": "#0B3D2E", "--shell-hover": "rgb(255 255 255 / 9%)", "--shell-border": "rgb(255 255 255 / 12%)",
    "--shell-fg": "#CFE7DA", "--shell-muted": "#8DBBA5", "--shell-icon": "#8DBBA5", "--shell-logo-bg": "rgb(255 255 255 / 12%)",
  },
  "Charcoal": {
    "--shell-bg": "#111827", "--shell-fg": "#D1D5DB", "--shell-muted": "#9CA3AF", "--shell-icon": "#9CA3AF",
  },
  "Light": {
    "--shell-bg": "#FFFFFF", "--shell-hover": "#F2F6FB", "--shell-border": "#E1E8F0", "--shell-fg": "#34506D", "--shell-fg-strong": "#0A1B2E",
    "--shell-muted": "#557392", "--shell-icon": "#7A8CA6", "--shell-logo-bg": "#112A46",
  },
};
const KEYS = Array.from(new Set(Object.values(PRESETS).flatMap((p) => Object.keys(p))));

export function PresetSwitcher() {
  const [active, setActive] = useState("Navy");
  function apply(name: string) {
    const root = document.documentElement;
    KEYS.forEach((key) => root.style.removeProperty(key));
    Object.entries(PRESETS[name]).forEach(([key, value]) => root.style.setProperty(key, value));
    setActive(name);
  }
  return (
    <div className="fixed bottom-4 right-4 z-[2000] flex gap-1 rounded-xl border border-navy-200 bg-white p-1 shadow-lg" role="group" aria-label="Sidebar colour preset">
      {Object.keys(PRESETS).map((name) => (
        <button key={name} type="button" aria-pressed={active === name} onClick={() => apply(name)}
          className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${active === name ? "bg-navy-800 text-white" : "text-navy-600 hover:bg-navy-50"}`}>
          {name}
        </button>
      ))}
    </div>
  );
}
