import { requestSchema } from "@/features/atlas/search/contracts";
import { normalize } from "@/features/atlas/search/normalize";
import { discover } from "@/features/atlas/search/retrieval";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  Link: '</atlas/places/NOTICE.txt>; rel="describedby", </atlas/places/CDLA-Permissive-2.0.txt>; rel="license", </atlas/places/apache-2.0.txt>; rel="license"',
};
function error(status: number, message: string) {
  return Response.json(
    { status: "error", message, data: null },
    { status, headers },
  );
}
function parse(url: string) {
  const params = new URL(url).searchParams;
  const number = (field: string, fallback?: number) => {
    const value = params.get(field);
    return value === null ? fallback : value.trim() ? Number(value) : NaN;
  };
  const request = requestSchema.safeParse({
    q: params.get("q") ?? "",
    scope: params.get("scope") ?? undefined,
    x: number("x", 0),
    y: number("y", 0),
    limit: number("limit"),
    offset: number("offset"),
    bounds: params
      .get("bounds")
      ?.split(",")
      .map((v) => (v.trim() ? Number(v) : NaN)),
    building: params.get("building") ?? undefined,
  });
  if (!request.success) return;
  const { scope, bounds, q, building } = request.data;
  if (
    scope === "view" &&
    (!bounds || bounds[0] >= bounds[2] || bounds[1] >= bounds[3])
  )
    return;
  if (building && (q || scope)) return;
  if (q ? q.length < 2 || !normalize(q) : !building && scope !== "nearby")
    return;
  return request.data;
}
export function GET(request: Request) {
  const input = parse(request.url);
  if (!input) return error(400, "Invalid place search");
  try {
    const started = performance.now();
    const result = discover(input);
    return Response.json(
      { status: "success", message: null, data: result.page },
      {
        headers: {
          ...headers,
          "Server-Timing":
            "places;dur=" + (performance.now() - started).toFixed(2),
          "X-Search-Queries": String(result.queries),
          "X-Search-Candidates": String(result.candidates),
        },
      },
    );
  } catch {
    console.error("action=places.search outcome=unavailable");
    return error(503, "Place search unavailable");
  }
}
