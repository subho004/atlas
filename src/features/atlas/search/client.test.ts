import { afterEach, expect, it, vi } from "vitest";
import { findPlaces } from "./client";

afterEach(() => vi.unstubAllGlobals());

it("preserves identifiers and aborts stale autocomplete requests", async () => {
  const controller = new AbortController();
  const get = vi.fn().mockResolvedValue(
    Response.json({
      status: "success",
      message: null,
      data: { items: [], next: null },
    }),
  );
  vi.stubGlobal("fetch", get);
  expect(
    await findPlaces(
      { q: "Urban Vault #468", x: 120, y: 86, scope: "auto" },
      controller.signal,
    ),
  ).toEqual({ items: [], next: null });
  expect(
    new URL(get.mock.calls[0][0], location.href).searchParams.get("q"),
  ).toBe("Urban Vault #468");
  controller.abort();
  expect(get.mock.calls[0][1].signal.aborted).toBe(true);
});
it("rejects corrupt place coordinates and server failures", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          status: "success",
          data: { items: [{ x: "not finite" }], next: null },
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 })),
  );
  for (let i = 0; i < 2; i++)
    await expect(
      findPlaces({ q: "HSR", x: 0, y: 0 }, new AbortController().signal),
    ).rejects.toThrow();
});

it("reuses a successful response only for the same map context", async () => {
  const get = vi.fn(async () =>
    Response.json({ status: "success", data: { items: [], next: null } }),
  );
  vi.stubGlobal("fetch", get);
  const controller = new AbortController();
  const request = { q: "Nandini", x: 10, y: 10 };
  await findPlaces(request, controller.signal);
  await findPlaces(request, controller.signal);
  await findPlaces({ ...request, x: 30 }, controller.signal);
  controller.abort();
  await expect(findPlaces(request, controller.signal)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(2);
});
