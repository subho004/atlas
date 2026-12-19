import { createContext } from "react";
import type { Place } from "../data";

export const Destination = createContext<((place: Place) => void) | undefined>(
  undefined,
);
