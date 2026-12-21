import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import { features, type FeatureAction } from "./feature-catalogue";

type FeaturesProps = {
  onAction: (action: FeatureAction) => void;
  unavailable: (action: FeatureAction) => string | undefined;
};

const categories = [...new Set(features.map((item) => item.category))];
const order = { Available: 0, Limited: 1, "Coming soon": 2 };

export function Features({ onAction, unavailable }: FeaturesProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const words = query.trim().toLowerCase().split(/\s+/);
  const matches = features.filter((item) => {
    if (category && item.category !== category) return false;
    if (availableOnly && item.status !== "Available") return false;
    const text = [item.title, item.category, item.description, item.location]
      .join(" ")
      .toLowerCase();
    return words.every((word) => text.includes(word));
  });

  function clear() {
    setCategory("");
    setQuery("");
    setAvailableOnly(false);
  }

  return (
    <>
      <label className="flex field items-center gap-2">
        <Search size={16} className="text-mist" aria-hidden />
        <span className="sr-only">Search features</span>
        <input
          className="min-h-9 min-w-0 flex-1 rounded-lg"
          type="search"
          value={query}
          placeholder="Search features"
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              event.currentTarget.closest("dialog")?.close();
            }
          }}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 text-xs">
        <label className="min-w-40 flex-1">
          <span className="sr-only">Feature category</span>
          <select
            className="field w-full"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={availableOnly}
            className="size-4 accent-sun"
            onChange={(event) => setAvailableOnly(event.target.checked)}
          />
          Available only
        </label>
      </div>
      <div className="flex min-h-10 items-center justify-between text-xs text-mist">
        <output>
          {matches.length} of {features.length} features
        </output>
        {(category || query || availableOnly) && (
          <button className="tool text-sun" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
      {!matches.length && (
        <p className="py-6 text-center text-mist">
          No matches. Try a different search or category.
        </p>
      )}
      {categories.map((name) => {
        const group = matches
          .filter((item) => item.category === name)
          .sort((a, b) => order[a.status] - order[b.status]);
        if (!group.length) return null;
        return (
          <section key={name} className="mb-4 last:mb-0">
            <h3 className="mb-1 text-sm font-semibold text-sun">{name}</h3>
            <ul className="divide-y divide-white/10 rounded-xl bg-white/5">
              {group.map((item) => {
                const { action, status, icon: Icon } = item;
                const target = status === "Coming soon" ? undefined : action;
                const reason = target && unavailable(target);
                const content = (
                  <>
                    <Icon size={16} className="mt-0.5 text-mist" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 font-medium">
                        {item.title}
                        {status !== "Available" && (
                          <span className="text-xs text-sun">{status}</span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-mist">
                        {item.description}
                      </span>
                      {reason && (
                        <span className="block text-xs text-sun">{reason}</span>
                      )}
                      {!target && status !== "Coming soon" && (
                        <span className="mt-1 block text-xs text-mist">
                          {item.location}
                        </span>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={item.id}>
                    {target ? (
                      <button
                        className="flex w-full scroll-mt-16 items-start gap-2 rounded-xl p-3 text-left enabled:hover:bg-white/5 disabled:cursor-not-allowed"
                        disabled={Boolean(reason)}
                        onClick={() => onAction(target)}
                      >
                        {content}
                        {!reason && (
                          <ChevronRight
                            size={16}
                            className="self-center text-sun"
                            aria-hidden
                          />
                        )}
                      </button>
                    ) : (
                      <div className="flex items-start gap-2 p-3">
                        {content}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </>
  );
}
