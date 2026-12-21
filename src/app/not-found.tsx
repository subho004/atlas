import Link from "next/link";

export const metadata = { title: "Page not found · Atlas" };

export default function NotFound() {
  return (
    <main className="m-auto max-w-lg p-8">
      <p className="font-mono text-sun">ATLAS / 404</p>
      <h1 className="mt-4 text-3xl font-semibold">Page not found</h1>
      <p className="my-5 text-base text-mist">
        Looking for a place in Bengaluru? Open the map and choose Places to
        search by name.
      </p>
      <nav className="flex flex-wrap gap-5 text-sun underline underline-offset-4">
        <Link href="/" prefetch={false}>
          Open the 3D map
        </Link>
        <Link href="/guide" prefetch={false}>
          Read the player guide
        </Link>
      </nav>
    </main>
  );
}
