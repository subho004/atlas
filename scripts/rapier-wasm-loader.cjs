// Turbopack loader: rapier3d-compat inlines its WebAssembly as base64. Load the
// identical .wasm file it ships instead, so the browser can stream and cache it.
const INLINE = /[\w$]+\.toByteArray\("[A-Za-z0-9+/=]{100000,}"\)\.buffer/;

module.exports = function rapierWasm(source) {
  if (!INLINE.test(source)) throw Error("Rapier inline wasm not found");
  return source.replace(
    INLINE,
    'new URL("./rapier_wasm3d_bg.wasm",import.meta.url).href',
  );
};
