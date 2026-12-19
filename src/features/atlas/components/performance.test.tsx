import { render, screen, within } from "@testing-library/react";
import { afterEach, it, expect } from "vitest";
import { ConditionsPanel } from "./conditions";
import { useAtlas } from "../store";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));
it("distinguishes visible texture estimates from tile cache usage", () => {
  useAtlas.setState({
    fps: 42,
    memory: 100,
    telemetry: {
      tiles: 15,
      triangles: 15000,
      p95: 32.58,
      textureBytes: 1572864,
    },
  });
  render(<ConditionsPanel />);
  const stats = within(
    screen.getByRole("region", { name: "Rendering performance" }),
  );
  expect(stats.getByText(/42 FPS/)).toHaveTextContent("32.6 ms p95");
  expect(stats.getByText(/15 visible tiles/)).toHaveTextContent(
    "15,000 triangles",
  );
  expect(stats.getByText(/100 MiB tile cache/)).toHaveTextContent(
    "1.5 MiB visible tile textures",
  );
});
it("omits percentile and visible counts until the first frame report", () => {
  render(<ConditionsPanel />);
  expect(
    screen.getByRole("region", { name: "Rendering performance" }),
  ).not.toHaveTextContent(/p95|visible/);
});
