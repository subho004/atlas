import { useState } from "react";
import { FolderOpen, Link2 } from "lucide-react";
import type { Receiver } from "../../radio/receiver";

export function PersonalSources({ radio }: { radio: Receiver }) {
  const [error, setError] = useState<string>();
  return (
    <div className="grid gap-3">
      <p className="text-mist">
        Personal sources are unverified. You’re responsible for having
        permission to play them.
      </p>
      <label className="grid gap-2">
        <span className="flex gap-2 font-medium">
          <FolderOpen size={16} className="text-sun" />
          Play a local file
        </span>
        <input
          type="file"
          accept="audio/*"
          className="w-full text-mist file:mr-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-snow"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            if (file) setError(radio.custom(file));
            e.currentTarget.value = "";
          }}
        />
        <span className="text-mist">Files stay on this device.</span>
      </label>
      <form
        className="grid gap-2 border-t border-white/10 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const result = radio.custom(
            String(new FormData(form).get("stream") ?? ""),
          );
          setError(result);
          if (!result) form.reset();
        }}
      >
        <label htmlFor="radio-stream" className="flex gap-2 font-medium">
          <Link2 size={16} className="text-sun" />
          Direct HTTPS stream
        </label>
        <p className="text-mist">
          Use MP3 or AAC with CORS enabled. Your browser contacts the host
          directly. Atlas won’t save the URL.
        </p>
        <div className="flex gap-2">
          <input
            id="radio-stream"
            name="stream"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="https://…"
            required
            maxLength={2048}
            className="field flex-1"
          />
          <button
            className="tool bg-sun px-3 text-ink hover:bg-sun/90 hover:text-ink"
            type="submit"
          >
            Play stream
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="text-sun">
          {error}
        </p>
      )}
    </div>
  );
}
