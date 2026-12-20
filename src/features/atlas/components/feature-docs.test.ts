// @vitest-environment node
import { format } from "prettier";
import { expect, it } from "vitest";
import { features } from "./feature-catalogue";

const categories = new Set(features.map((item) => item.category));

it("keeps the player directory and coverage aligned with the in-game catalogue", async () => {
  const guide = [
    "# Things to do in Atlas",
    "Open **Features** beside Fly and Walk. Search for an activity or choose a category. Rows with arrows open a tool or start an action. Other rows show where to try the activity. **Available only** hides limited activities. If a shortcut is disabled, follow the hint first.",
    "Try **Explore neighbourhoods**, pick a locality, then open **Features** again and choose **Walk**. Use **Switch perspective** to see your character. Press Escape or tap outside to close the guide.",
  ];
  for (const category of categories) {
    guide.push(
      "## " + category,
      features
        .filter(
          (item) => item.category === category && item.status !== "Coming soon",
        )
        .map(
          (item) =>
            "- **" +
            item.title +
            "**" +
            (item.status === "Limited" ? " (limited)" : "") +
            " — " +
            item.description +
            " _" +
            item.location +
            "._",
        )
        .join("\n"),
    );
  }
  const inventory = [
    "# Feature inventory",
    "[Player guide](player_feature_guide.md) · [Status and restrictions](feature_status.md) · [Control paths](feature_coverage.md)",
  ];
  for (const status of ["Available", "Limited", "Coming soon"]) {
    const entries = features.filter((item) => item.status === status);
    inventory.push(
      "## " + status + " (" + entries.length + ")",
      entries
        .map(
          (item) =>
            "- `" + item.id + "` · " + item.title + " — " + item.description,
        )
        .join("\n") || "No announced activities in this category.",
    );
  }
  const coverage = [
    "# Catalogue coverage",
    "Each row links an activity to its location in the game. The shortcut opens the relevant tool or performs the action. Guide-only rows explain contextual interactions.",
    "| Category | Activity | Entry ID | In Atlas | Shortcut |\n|---|---|---|---|---|\n" +
      features
        .map(
          (item) =>
            "| " +
            [
              item.category,
              item.title,
              item.id,
              item.location,
              item.action ?? "Guide only",
            ].join(" | ") +
            " |",
        )
        .join("\n"),
  ];
  for (const [name, lines] of Object.entries({
    player_feature_guide: guide,
    feature_inventory: inventory,
    feature_coverage: coverage,
  })) {
    const text = await format(lines.join("\n\n"), { parser: "markdown" });
    await expect(text).toMatchFileSnapshot(
      "../../../../docs/feature_catalogue/" + name + ".md",
    );
  }
});
