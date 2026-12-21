import Image from "next/image";
import Link from "next/link";
import { pageMetadata, PageSchema } from "../site";

export const metadata = pageMetadata("/guide");

const steps = [
  {
    title: "Find MG Road",
    text: "Open Places (M), expand Central Bengaluru and choose MG Road. You can also search for a street, shop or address. If a result falls outside the 3D map, use its coordinates and map link.",
  },
  {
    title: "Fly down to street level",
    text: "Drag to look around. In Fly, hold Q to descend or E to climb. Switch to Walk (V) to land on a nearby clear road or path. Move with WASD or the touch joystick. Tap the camera or press B to switch between first and third person.",
  },
  {
    title: "Check your position",
    text: "Select the location beside the minimap or below the map button on mobile. You are here shows your in-game position and heading. If it says you’re south of a landmark, head north to reach it.",
  },
  {
    title: "Catch an auto to Cubbon Park",
    text: "In Walk, choose Enter auto near a passenger auto, or try Hail auto beside a connected street. Open Destination (M) and search for Cubbon Park or tap the map. Choose Fit route to see the trip. The driver follows traffic to a reachable stop. Exit with J and walk the remaining distance.",
  },
  {
    title: "Pick a nearby mission",
    text: "Open Missions (N) and choose Nearby to look for a challenge within 750 metres. If none appear, try another area. For a different view of the same walk, open Environment (T) and change the time of day.",
  },
];

export default function GuidePage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pt-5 pb-16 sm:px-10">
      <PageSchema path="/guide" />
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-3 border-b border-white/15 pb-4 font-medium"
      >
        <Link
          href="/"
          prefetch={false}
          className="py-2 text-sun hover:underline"
        >
          Atlas
        </Link>
        <span aria-hidden="true" className="text-mist/70">
          /
        </span>
        <span aria-current="page">Player guide</span>
      </nav>
      <header className="grid items-center gap-7 py-9 md:grid-cols-2 md:py-14">
        <div>
          <p className="mb-4 font-mono text-xs tracking-widest text-sun uppercase">
            Bengaluru · India
          </p>
          <h1 className="text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            Your first trip through Bengaluru in Atlas
          </h1>
          <p className="mt-4 max-w-md text-lg leading-7 text-mist">
            Start above MG Road, walk down to the kerb and take an auto to
            Cubbon Park in this 3D browser simulation.
          </p>
          <Link
            href="/"
            prefetch={false}
            className="mt-6 inline-flex min-h-11 items-center gap-4 rounded-lg bg-sun px-5 font-semibold text-ink hover:bg-snow"
          >
            Explore Bengaluru <span aria-hidden="true">→</span>
          </Link>
        </div>
        <picture>
          <source
            type="image/webp"
            media="(max-width: 767px)"
            srcSet="/bengaluru-atlas-768.webp"
          />
          <Image
            src="/bengaluru-atlas.jpg"
            alt="Third-person flight over a Bengaluru neighbourhood and lake with the Atlas map and controls visible"
            width={1440}
            height={810}
            unoptimized
            loading="eager"
            fetchPriority="high"
            className="h-auto w-full rounded-xl border border-white/15"
          />
        </picture>
      </header>
      <div className="grid gap-10 border-t border-white/15 pt-9 lg:grid-cols-3">
        <ol className="space-y-8 lg:col-span-2">
          {steps.map(({ title, text }, index) => (
            <li key={title} className="flex gap-4 sm:gap-6">
              <span aria-hidden="true" className="mt-1 font-mono text-sun">
                0{index + 1}
              </span>
              <div>
                <h2 className="text-xl font-semibold">{title}</h2>
                <p className="mt-2 max-w-prose text-base leading-7 text-mist">
                  {text}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <aside className="self-start rounded-xl bg-white/5 p-6 text-base leading-7 text-mist">
          <h2 className="text-xl font-semibold text-snow">
            How accurate is the map?
          </h2>
          <p className="mt-3">
            Atlas uses data from{" "}
            <a
              className="text-sun underline underline-offset-4"
              href="https://www.openstreetmap.org/copyright"
            >
              OpenStreetMap contributors
            </a>{" "}
            and the{" "}
            <a
              className="text-sun underline underline-offset-4"
              href="https://overturemaps.org/"
            >
              Overture Maps Foundation
            </a>
            . Coverage varies across Bengaluru and the outskirts. Tap a roof in
            Fly to check the source of its height.
          </p>
          <p className="mt-4">
            Many heights and street details are estimates. Traffic, pedestrians
            and auto trips are simulated. Check a current travel service before
            making a real journey.
          </p>
        </aside>
      </div>
    </main>
  );
}
