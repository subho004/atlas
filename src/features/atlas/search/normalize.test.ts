import { expect, it } from "vitest";
import { normalize } from "./normalize";

it("folds separators and digit boundaries without losing numbers", () => {
  expect(normalize("UrbanVault-468")).toBe("urbanvault 468");
  expect(normalize("  Urban Vault @ ４６８ ")).toBe("urban vault 468");
  expect(normalize("MP09 Café")).toBe("mp 09 cafe");
  expect(normalize("೧೭ನೇ ಅಡ್ಡ ರಸ್ತೆ")).toBe("17 ನೇ ಅಡ್ಡ ರಸ್ತೆ");
  expect(normalize("ಹೊಸೂರು ರಸ್ತೆ")).toBe("ಹೊಸೂರು ರಸ್ತೆ");
});
it("expands street and business abbreviations on both sides of a search", () => {
  expect(normalize("17th Cross Rd.")).toBe(normalize("17 Cross Road"));
  expect(normalize("Aston Service Apts")).toBe(
    normalize("Aston Service Apartments"),
  );
  expect(normalize("Adamas Tech Consulting Pvt. Ltd.")).toBe(
    normalize("Adamas Tech Consulting Private Limited"),
  );
  expect(normalize("Shri Primus Apts, Blr")).toBe(
    normalize("Sree Primus Apartments, Bengaluru"),
  );
  expect(normalize("HelloWorld 27thMain")).toBe(
    normalize("HelloWorld 27 Main"),
  );
  expect(normalize("King’s Elegance")).toBe(normalize("Kings Elegance"));
  expect(normalize("H.S.R. Layout")).toBe(normalize("HSR Layout"));
});
