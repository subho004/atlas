// The Cloudflare export overwrites this with a versioned prefix, so browsers
// can keep map and engine files without asking again on every visit.
export const ASSET_BASE: string = "";

/** The URL of a file under public/atlas or public/cesium. */
export const asset = (path: string) => ASSET_BASE + path;
