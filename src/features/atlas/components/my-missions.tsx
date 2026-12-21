import { useState, useEffect, useRef } from "react";
import { Download, Plus, Upload } from "lucide-react";
import { addMission, decode, share, useLibrary } from "../missions/library";
import { deleteCustom, useMissions } from "../missions/engine";
import { registry } from "../missions/session";
import { MissionEditor } from "./mission-editor";
import { MissionsCard } from "./missions-card";
import type { Draft } from "../missions/custom";

function download(draft: Draft) {
  const url = URL.createObjectURL(
    new Blob([share(draft)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "atlas-mission.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function MyMissions() {
  const { items, error } = useLibrary();
  const active = useMissions((s) => s.active);
  const [editor, edit] = useState(false);
  const [confirm, ask] = useState("");
  const [issue, report] = useState("");
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function save(d: Draft) {
    request.current?.abort();
    request.current = new AbortController();
    await addMission(d, request.current.signal);
    edit(false);
  }
  if (error) return <p role="alert">{error}</p>;
  if (editor)
    return (
      <MissionEditor
        onSave={save}
        onCancel={() => {
          request.current?.abort();
          edit(false);
        }}
      />
    );
  return (
    <section
      className="grid gap-3 text-xs wrap-anywhere"
      aria-label="Saved missions"
    >
      <div className="flex gap-2">
        <button
          disabled={busy}
          className="tool bg-sun px-3 text-ink hover:bg-snow hover:text-ink"
          onClick={() => {
            report("");
            ask("");
            edit(true);
          }}
        >
          <Plus size={15} />
          Create mission
        </button>
        <button
          className="tool px-2"
          onClick={() => file.current?.click()}
          disabled={busy}
        >
          <Upload size={14} />
          {busy ? "Checking places…" : "Import JSON"}
        </button>
        <input
          hidden
          aria-label="Import mission file"
          type="file"
          ref={file}
          accept=".json,application/json"
          onChange={async (e) => {
            const selected = e.target.files?.[0];
            e.target.value = "";
            if (!selected) return;
            report("");
            setBusy(true);
            try {
              await save(await decode(selected));
            } catch (err) {
              report(
                err instanceof Error
                  ? err.message
                  : "Cannot import this mission.",
              );
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
      <p className="text-mist">
        Saved in this browser. Progress stays in this tab. Export shares the
        route, place searches and instructions. Timers keep running while away.
      </p>
      {issue && <p role="alert">{issue}</p>}
      {!items.length && (
        <p className="rounded-xl border border-dashed border-white/20 p-4">
          Choose a starting place and up to nine stops to build your first
          Bengaluru challenge.
        </p>
      )}
      {items.map(({ id, draft }) => {
        const m = registry.get(id);
        if (!m) return null;
        return (
          <div key={id} className="border-t border-white/10 pt-2">
            <MissionsCard mission={m} pinned={id === active} />
            <div className="flex flex-wrap items-center gap-1">
              <button className="tool px-2" onClick={() => download(draft)}>
                <Download size={14} />
                Export JSON
              </button>
              {active !== id &&
                (confirm === id ? (
                  <>
                    <button
                      className="tool px-2 text-sun"
                      onClick={() => {
                        try {
                          deleteCustom(id);
                          ask("");
                        } catch (err) {
                          report(
                            err instanceof Error
                              ? err.message
                              : "Delete failed.",
                          );
                        }
                      }}
                    >
                      Confirm delete
                    </button>
                    <button className="tool px-1" onClick={() => ask("")}>
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    className="tool px-2 text-mist"
                    onClick={() => ask(id)}
                  >
                    Delete
                  </button>
                ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
