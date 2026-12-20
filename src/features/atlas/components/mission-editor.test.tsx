import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { it, expect, vi } from "vitest";
import { findPlaces } from "../search/client";
import { MissionEditor } from "./mission-editor";

vi.mock("../search/client", () => ({ findPlaces: vi.fn() }));

const park = {
  id: "park",
  name: "Cubbon Park",
  x: -4854,
  y: 6864,
  aliases: [],
  category: "park",
  address: "Central",
  locality: "Bengaluru",
  postcode: "",
  sources: ["park"],
  distance: 10,
  inScene: true,
  reason: "Exact name",
  score: 1,
};
it("builds an ordered itinerary and keeps the form on a rejected save", async () => {
  const user = userEvent.setup();
  const save = vi.fn().mockRejectedValue(new Error("Already saved"));
  const lake = { ...park, id: "lake", name: "Agara Lake", x: 100, y: 200 };
  vi.mocked(findPlaces).mockResolvedValue({ items: [park, lake], next: null });
  render(<MissionEditor onSave={save} onCancel={vi.fn()} />);
  await user.type(screen.getByLabelText("Mission title"), "Water and trees");
  await user.type(screen.getByLabelText("Time limit in minutes"), "10");
  const add = async (name: string) => {
    await user.type(screen.getByLabelText("Find a place"), name);
    await user.click(
      await screen.findByRole("button", { name: new RegExp("Add " + name) }),
    );
  };
  await add("Cubbon");
  const submit = screen.getByRole("button", { name: "Save mission" });
  expect(submit).toBeDisabled();
  await add("Agara");
  await user.click(screen.getByLabelText("Move stop 2 up"));
  await user.selectOptions(screen.getByLabelText("Objective 2"), "weather");
  await user.type(screen.getByLabelText("Instructions 2"), "Try rain");
  await user.click(submit);
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      title: "Water and trees",
      limit: 10,
      stops: [
        expect.objectContaining({
          query: "Agara",
          id: "lake",
          action: "visit",
        }),
        expect.objectContaining({
          query: "Cubbon",
          id: "park",
          action: "weather",
          instructions: "Try rain",
        }),
      ],
    }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent("Already saved");
  await user.click(screen.getByLabelText("Remove stop 1"));
  expect(submit).toBeDisabled();
});
it("retries failed queries and excludes places outside coverage", async () => {
  const user = userEvent.setup();
  vi.mocked(findPlaces)
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce({
      items: [
        { ...park, x: 90000 },
        { ...park, inScene: false },
      ],
      next: null,
    });
  render(<MissionEditor onSave={vi.fn()} onCancel={vi.fn()} />);
  await user.type(screen.getByLabelText("Find a place"), "park");
  await user.click(await screen.findByRole("button", { name: "Retry" }));
  expect(
    await screen.findByText(/No matches in the playable area/),
  ).toBeVisible();
});
