import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createNavigation } from "../engine/navigation";
import { loadWalkCell } from "../engine/navigation/regional-walk";
import { subscribe, type Evidence } from "../missions/events";
import { useAtlas } from "../store";
import { MissionTravel } from "./mission-travel";

const target = { name: "Cubbon Park", x: -4854, y: 6864, radius: 90 };
const button = () => screen.getByRole("button", { name: "Go to stop" });
const signals: Evidence[] = [];
let stop: () => void;
beforeEach(() => {
  const nav = createNavigation(
    document.createElement("canvas"),
    {
      ground: Array.from({ length: 129 }, () => Array<number>(129).fill(0)),
      roads: [
        {
          line: [
            [-12, 0],
            [12, 0],
          ],
        },
      ],
      buildings: [],
      water: [],
      trunks: [],
    },
    undefined,
    undefined,
    undefined,
    loadWalkCell,
  );
  useAtlas.setState({ nav, status: "" });
  stop = subscribe((signal) => signals.push(signal));
});
afterEach(() => {
  stop();
  signals.length = 0;
  useAtlas.getState().nav?.destroy();
  useAtlas.setState(useAtlas.getInitialState(), true);
  vi.unstubAllGlobals();
});

it("switches out of Walk to load a regional stop and marks it as assisted", async () => {
  const user = userEvent.setup();
  const nav = useAtlas.getState().nav;
  await nav?.mode(true);
  useAtlas.setState({ walk: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      const bytes = new ArrayBuffer(20);
      new DataView(bytes).setUint32(0, 0x46546c67, true);
      return new Response(bytes);
    }),
  );
  render(<MissionTravel target={target} />);
  expect(screen.getByText("Assisted travel")).toBeVisible();
  await user.click(button());
  expect(useAtlas.getState().walk).toBe(false);
  expect(signals).toMatchObject([{ event: "relocate", value: "jump" }]);
  for (let i = 0; i < 45; i++) nav?.update(0.1);
  expect(nav?.update(0)).toMatchObject({ x: target.x, y: target.y - 25 });
});

it("keeps the current camera and travel classification when regional data fails", async () => {
  const user = userEvent.setup();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(null, { status: 503 })),
  );
  render(<MissionTravel target={target} />);
  await user.click(button());
  expect(await screen.findByRole("alert")).toHaveTextContent("Cannot reach");
  expect(button()).toBeEnabled();
  expect(signals).toEqual([]);
});

it("aborts a superseded stop before changing the camera", async () => {
  const user = userEvent.setup();
  let signal: AbortSignal | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, options: RequestInit) => {
      signal = options.signal ?? undefined;
      return new Promise<Response>((_resolve, reject) =>
        options.signal?.addEventListener("abort", () =>
          reject(Error("Cancelled")),
        ),
      );
    }),
  );
  const view = render(<MissionTravel target={target} />);
  await user.click(button());
  view.unmount();
  expect(signal?.aborted).toBe(true);
  expect(signals).toEqual([]);
});

it("flies to an assisted lake visit if the safe landing misses its radius", async () => {
  const nav = useAtlas.getState().nav!;
  await nav.mode(true);
  useAtlas.setState({ walk: true });
  vi.spyOn(nav, "go").mockReturnValue({ x: 591.82, y: 1585.59 });
  const scenic = vi.spyOn(nav, "scenic");
  render(
    <MissionTravel
      target={{ x: 625.21, y: 1694.48, name: "Bellandur Lake", radius: 90 }}
    />,
  );
  await userEvent.setup().click(button());
  expect(useAtlas.getState().walk).toBe(false);
  expect(scenic).toHaveBeenCalledWith(
    expect.objectContaining({ x: 625.21, y: 1669.48 }),
  );
});
