import { asset } from "@/lib/assets";
import { RepositoryLink } from "./repository-link";
import { Missions } from "./missions";
import { Settings } from "./settings";
import { FeatureGuide } from "./feature-guide";
import { Controls } from "./controls";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { patch } from "../store";
import { ConditionsPanel } from "./conditions";
import { Places } from "./places";
export function Panel({ title: page }: { title: string }) {
  const tab =
    page === "Profile" ? "profile" : page === "MyMissions" ? "mine" : undefined;
  const title = tab ? "Missions" : page;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="fixed inset-auto top-4 right-4 max-h-[calc(100dvh-2rem)] w-96 max-w-[calc(100vw-2rem)] overscroll-contain surface px-5 pb-5 text-snow backdrop:bg-black/15"
      aria-label={title}
      onClose={(event) => {
        event.currentTarget
          .closest("main")
          ?.querySelector("canvas")
          ?.focus({ preventScroll: true });
        patch({ panel: null });
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          (e.clientX < e.currentTarget.getBoundingClientRect().left ||
            e.clientX > e.currentTarget.getBoundingClientRect().right ||
            e.clientY > e.currentTarget.getBoundingClientRect().bottom ||
            e.clientY < e.currentTarget.getBoundingClientRect().top)
        )
          dialog.current?.close();
      }}
    >
      <div className="sticky top-0 z-10 mb-2 flex items-center justify-between bg-ink py-2">
        <h2 className="mr-auto text-lg font-semibold">{title}</h2>
        <RepositoryLink />
        <button
          aria-label="Close"
          className="tool"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} />
        </button>
      </div>
      {title === "Features" && <FeatureGuide />}
      {title === "Environment" && <ConditionsPanel />}
      {title === "Places" && <Places />}
      {title === "Missions" && <Missions initialTab={tab} />}
      {title === "Settings" && <Settings />}
      {title === "Controls" && <Controls />}
      {title === "Sources" && (
        <div className="grid gap-4 leading-relaxed">
          <p>Bengaluru and outskirts · India</p>
          <details>
            <summary className="cursor-pointer text-sun">
              Construction demos and real projects
            </summary>
            <p>
              East and North are fictional sites. Their 90-day construction
              stages and work shifts are simulated. In Environment try 18
              December 2026, Clear, 10:00 and 1×.
            </p>
            <p>
              Separate public records from{" "}
              <a
                className="text-sun underline"
                href="https://kride.in/awarded-tender/"
              >
                K-RIDE
              </a>{" "}
              cover station works on Bengaluru Suburban Rail packages C2B and
              C4B in March and April 2025. These awards establish project scope
              only. Atlas does not depict live progress on those contracts.
            </p>
          </details>
          <p>
            Rendered with{" "}
            <a
              className="text-sun underline"
              href={asset("/cesium/LICENSE.md")}
            >
              CesiumJS
            </a>
            . Surface textures by Charlotte Baglioni, Rob Tuytel and Amal Kumar
            via{" "}
            <a
              className="text-sun underline"
              href="https://polyhaven.com/license"
            >
              Poly Haven (CC0)
            </a>
            .
          </p>
          <p>
            Head geometry from the{" "}
            <a
              className="text-sun underline"
              href="https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data/3dobjs/base.obj"
            >
              MakeHuman CC0 base mesh
            </a>
            .
          </p>
          <p>
            © OpenStreetMap contributors and Overture Maps Foundation. Includes
            Google Open Buildings and Microsoft Global ML Building Footprints.
            Satellite height estimates across Bengaluru use{" "}
            <a
              className="text-sun underline"
              href="https://sites.research.google/gr/open-buildings/temporal/"
            >
              Google Research Open Buildings 2.5D Temporal
            </a>
            . Contains modified Copernicus Sentinel data (2023).{" "}
            <a
              className="text-sun underline"
              href="https://opendatacommons.org/licenses/odbl/1-0/"
            >
              ODbL 1.0
            </a>
          </p>
          <p>
            ©{" "}
            <a
              className="text-sun underline"
              href="https://esa-worldcover.org/en/data-access"
            >
              ESA WorldCover project 2021
            </a>{" "}
            / Contains modified Copernicus Sentinel data (2021) processed by ESA
            WorldCover consortium. Vegetation mix adapted under CC BY 4.0.
          </p>
          <p>
            Settlement and airport coordinates adapted from{" "}
            <a className="text-sun underline" href="https://www.geonames.org/">
              GeoNames
            </a>{" "}
            (
            <a
              className="text-sun underline"
              href="https://creativecommons.org/licenses/by/4.0/"
            >
              CC BY 4.0
            </a>
            ). Place discovery uses Overture Places, including Meta, Microsoft,
            DAC, Uberall, PinMeTo and OpenTravel ({" "}
            <a
              className="text-sun underline"
              href={asset("/atlas/places/CDLA-Permissive-2.0.txt")}
            >
              CDLA Permissive 2.0
            </a>
            ), AllThePlaces (CC0) and{" "}
            <a
              className="text-sun underline"
              href={asset("/atlas/places/NOTICE.txt")}
            >
              Foursquare OS Places
            </a>{" "}
            (
            <a
              className="text-sun underline"
              href={asset("/atlas/places/apache-2.0.txt")}
            >
              Apache 2.0
            </a>
            ). Records are filtered, normalized and indexed across Bengaluru.
          </p>
          <p>
            Building outlines and roads come from mapped data. Most heights,
            façades, rooftop details, street widths, trees, railings, parked
            vehicles and other fixtures are inferred. Street activity, transit
            schedules and shop hours are simulated.
          </p>
          <a
            className="text-sun underline"
            href="https://github.com/subho004/atlas/tree/main/data"
          >
            Place release and source terms
          </a>
          <a
            className="text-sun underline"
            href={asset("/atlas/data.json")}
            download
          >
            Download HSR district database
          </a>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sun underline">
            <a href={asset("/atlas/life.json")} download>
              HSR street network
            </a>
            <a href={asset("/atlas/metro.json")} download>
              Rail alignment
            </a>
          </div>
          <p className="text-xs text-mist">
            Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014
            and © Airbus Defence and Space GmbH 2014–2018, provided under
            COPERNICUS by the European Union and ESA. All rights reserved.
          </p>
        </div>
      )}
    </dialog>
  );
}
