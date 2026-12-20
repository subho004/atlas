// The generator and Web Worker must agree on the routing of every posting.
export const pageSize = 128;
export const format = 1;

export function bucket(group: string, key: string) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  }
  return group + ((hash >>> 0) % (group === "w" ? 2560 : 1024));
}

export function wordBucket(term: string) {
  return term.length < 3 ? bucket("s", term) : bucket("w", term.slice(0, 3));
}

export function grams(text: string) {
  const chars = Array.from(text);
  return chars.slice(2).map((c, i) => chars[i] + chars[i + 1] + c);
}
