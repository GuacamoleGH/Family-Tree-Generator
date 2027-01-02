import { useEffect, useId, useState } from "react";
import { normalize } from "./model";
import { pb } from "./api";

export function Place({
  label,
  value,
  change,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
}) {
  const id = useId();
  const [active, open] = useState(false);
  const [unavailable, fail] = useState(false);
  const [items, set] = useState<string[]>([]);
  const [index, highlight] = useState(-1);
  const query = normalize(value.trim());
  useEffect(() => {
    fail(false);
    set([]);
    highlight(-1);
    if (!active || query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const results = await pb.send<string[]>("/api/raices/places", {
          method: "POST",
          body: { q: query },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) set(results);
      } catch {
        if (!controller.signal.aborted) fail(true);
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, active]);
  useEffect(() => {
    if (items.length || unavailable)
      document
        .getElementById(id + "-list")
        ?.scrollIntoView({ block: "nearest" });
  }, [items, unavailable, id]);
  function choose(item: string) {
    change(item);
    open(false);
  }
  return (
    <div className="place">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={items.length > 0}
        aria-autocomplete="list"
        aria-controls={id + "-list"}
        aria-activedescendant={index >= 0 ? id + "-" + index : undefined}
        autoComplete="off"
        value={value}
        maxLength={250}
        onFocus={() => open(true)}
        onBlur={() => open(false)}
        onChange={(e) => {
          open(true);
          change(e.target.value);
        }}
        onKeyDown={(e) => {
          if (!items.length) return;
          if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            open(false);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next =
              e.key === "ArrowDown"
                ? (index + 1) % items.length
                : index <= 0
                  ? items.length - 1
                  : index - 1;
            highlight(next);
            document
              .getElementById(id + "-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
          if (e.key === "Enter" && index >= 0) {
            e.preventDefault();
            choose(items[index]);
          }
        }}
      />
      {unavailable && (
        <small id={id + "-list"} role="status">
          Lugares no disponibles
        </small>
      )}
      {items.length > 0 && (
        <div
          className="places"
          role="listbox"
          id={id + "-list"}
          aria-label={"Sugerencias de " + label.toLowerCase()}
        >
          {items.map((s, i) => (
            <button
              type="button"
              tabIndex={-1}
              role="option"
              aria-selected={i === index}
              key={s}
              id={id + "-" + i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
