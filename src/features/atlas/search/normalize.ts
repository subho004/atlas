// Shared by the offline index builder and the query path. Rebuild postings if these rules change.
const terms = new Map(
  Object.entries({
    rd: "road",
    st: "street",
    crs: "cross",
    sec: "sector",
    ft: "feet",
    extn: "extension",
    ave: "avenue",
    blvd: "boulevard",
    ln: "lane",
    apt: "apartment",
    apts: "apartment",
    apartments: "apartment",
    bldg: "building",
    ltd: "limited",
    pvt: "private",
    intl: "international",
    centre: "center",
    ctr: "center",
    bangalore: "bengaluru",
    blr: "bengaluru",
    bglr: "bengaluru",
    shri: "sri",
    sree: "sri",
    shree: "sri",
  }),
);

export function decimalDigits(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[०-९೦-೯]/g, (d) =>
      String(d.charCodeAt(0) - (d >= "೦" ? 0x0ce6 : 0x0966)),
    );
}

export function normalize(text: string): string {
  const folded = decimalDigits(text)
    .toLowerCase()
    .normalize("NFD")
    // Removing every mark would also erase vowels from Kannada names.
    .replace(/(\p{Script=Latin})\p{M}+/gu, "$1")
    .normalize("NFC")
    .replace(/['’]/gu, "")
    .replace(/&/g, " and ")
    .replace(/\b(?:[a-z]\.)+[a-z]\b/g, (initials) =>
      initials.replaceAll(".", ""),
    )
    .replace(/(\d)(?:st|nd|rd|th)(?=\b|main|cross|avenue)/g, "$1 ");
  const tokens = folded.match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
  return tokens.map((t) => terms.get(t) ?? t).join(" ");
}

export function locationTerms(p: {
  x: number;
  y: number;
  address: string;
  locality: string;
  postcode?: string;
}) {
  return normalize(
    [
      p.address,
      p.locality,
      p.postcode,
      Math.max(Math.abs(p.x), Math.abs(p.y)) <= 2048 ? "HSR Layout" : "",
    ].join(" "),
  );
}
export function tile(x: number, y: number) {
  return (
    "c" + (Math.floor(x / 1000) + 100) + "y" + (Math.floor(y / 1000) + 100)
  );
}
