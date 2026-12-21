import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, expect, it, vi } from "vitest";
import { features } from "./feature-catalogue";
import { Features } from "./features";

it("groups features and combines category, text and availability filters", async () => {
  const user = userEvent.setup();
  render(<Features onAction={vi.fn()} unavailable={() => undefined} />);
  const categories = new Set(features.map((item) => item.category));
  for (const name of categories) {
    expect(screen.getByRole("heading", { name })).toBeVisible();
  }
  await user.click(screen.getByLabelText("Available only"));
  expect(screen.queryByText("Limited")).not.toBeInTheDocument();
  expect(screen.queryByText("Coming soon")).not.toBeInTheDocument();
  const example = features.find((item) => item.status === "Available");
  assert(example);
  await user.selectOptions(
    screen.getByLabelText("Feature category"),
    example.category,
  );
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  const input = screen.getByRole("searchbox", { name: "Search features" });
  await user.type(input, example.title.toUpperCase());
  expect(screen.getByText(example.title)).toBeVisible();
  await user.type(input, " zzznoresult");
  expect(screen.getByRole("status")).toHaveTextContent("0 of");
  expect(screen.getByText(/No matches/)).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(input).toHaveValue("");
  expect(screen.getByLabelText("Available only")).not.toBeChecked();
  expect(screen.getAllByRole("listitem")).toHaveLength(features.length);
});

it("only launches supported actions and explains temporary restrictions", async () => {
  const user = userEvent.setup();
  const onAction = vi.fn();
  render(
    <Features
      onAction={onAction}
      unavailable={(action) =>
        action === "Walk" ? "Landing in progress" : undefined
      }
    />,
  );
  const actions = features.filter(
    (item) => item.action && item.status !== "Coming soon",
  );
  expect(screen.getAllByRole("button")).toHaveLength(actions.length);
  const walk = screen.getAllByRole("button", {
    name: /Landing in progress/,
  })[0];
  expect(walk).toBeDisabled();
  await user.click(walk);
  expect(onAction).not.toHaveBeenCalled();
  const fly = actions.find((item) => item.action === "Fly");
  assert(fly);
  await user.click(screen.getByText(fly.title));
  expect(onAction).toHaveBeenCalledWith("Fly");
});
