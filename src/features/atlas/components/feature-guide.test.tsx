import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { useAtlas } from "../store";
import { FeatureGuide } from "./feature-guide";

afterEach(() => useAtlas.setState(useAtlas.getInitialState(), true));

it("opens the selected mission section without awarding a discovery", async () => {
  const user = userEvent.setup();
  useAtlas.setState({ panel: "Features" });
  render(<FeatureGuide />);
  await user.click(screen.getByRole("button", { name: /^Create a mission/ }));
  expect(useAtlas.getState().panel).toBe("MyMissions");
});

it("routes radio choices to the receiver's matching tab", async () => {
  const user = userEvent.setup();
  render(<FeatureGuide />);
  await user.click(screen.getByRole("button", { name: /^Browse the FM dial/ }));
  expect(useAtlas.getState()).toMatchObject({
    panel: null,
    radioOpen: true,
    radioTab: "FM",
  });
});

it("reserves the place picker for the passenger's destination while riding", async () => {
  const user = userEvent.setup();
  useAtlas.setState({
    panel: "Features",
    walk: true,
    ride: {
      available: false,
      riding: true,
      enter: vi.fn(),
      exit: vi.fn(),
      brake: vi.fn(),
      release: vi.fn(),
      routeTo: vi.fn(),
    },
  });
  render(<FeatureGuide />);
  expect(
    screen.getByRole("button", { name: /^Search for places/ }),
  ).toBeDisabled();
  await user.click(screen.getByRole("button", { name: /^Choose a stop/ }));
  expect(useAtlas.getState().panel).toBe("Places");
});
