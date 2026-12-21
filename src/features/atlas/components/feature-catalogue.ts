import {
  type LucideIcon,
  MapPin,
  Footprints,
  Navigation,
  Camera,
  CarFront,
  Flag,
  Users,
  Sun,
  Radio,
  Layers,
  Settings2,
  Waves,
  Compass,
  TrainFront,
  Map,
  Music,
  Search,
  PawPrint,
  Clock,
  Trophy,
  CloudRain,
  Route,
  Headphones,
  HardHat,
  Wind,
} from "lucide-react";

export type FeatureAction =
  | "Walk"
  | "Fly"
  | "Places"
  | "Missions"
  | "Settings"
  | "Environment"
  | "Sources"
  | "Controls"
  | "Radio"
  | "Intelligence"
  | "Camera"
  | "Swim"
  | "Destination"
  | "FM"
  | "Personal"
  | "Profile"
  | "MyMissions"
  | "Ride";
export type Feature = {
  id: string;
  category: string;
  title: string;
  description: string;
  status: "Available" | "Limited" | "Coming soon";
  action?: FeatureAction;
  icon: LucideIcon;
  location: string;
};

function group(category: string) {
  return (
    id: string,
    icon: LucideIcon,
    title: string,
    description: string,
    location: string,
    action?: FeatureAction,
    status: Feature["status"] = "Available",
  ): Feature => ({
    id,
    icon,
    title,
    description,
    location,
    action,
    status,
    category,
  });
}

const explore = group("Explore Bengaluru");
const move = group("Move around");
const rides = group("Travel by road");
const missions = group("Missions & activities");
const city = group("Living city");
const sky = group("Time & weather");
const maps = group("City Intelligence");
const music = group("Radio & sound");
const setup = group("Controls & display");

export const features: readonly Feature[] = [
  explore(
    "search",
    Search,
    "Search for places",
    "Find landmarks, shops and offices by name or number.",
    "Places → Search Bengaluru places",
    "Places",
  ),
  explore(
    "regions",
    Map,
    "Explore neighbourhoods",
    "Choose a region and visit a locality on the map.",
    "Places → Bengaluru",
    "Places",
  ),
  explore(
    "position",
    Compass,
    "Where am I?",
    "Check your heading, coordinates and distance from a nearby landmark.",
    "Places → You are here",
    "Places",
  ),
  explore(
    "nearby",
    MapPin,
    "Look nearby",
    "Pick a map point or search around your position.",
    "Places → Find on map",
    "Places",
  ),
  explore(
    "tours",
    Compass,
    "Try a quick tour",
    "Choose a viewpoint or let Surprise me pick one.",
    "Places → Quick tours",
    "Places",
  ),
  explore(
    "details",
    MapPin,
    "Check a place",
    "Open a result to see details and sources.",
    "Places → Search results",
    "Places",
  ),
  explore(
    "nandi",
    Navigation,
    "Visit the Nandi Hills approach",
    "Choose Nandi Hills approach in Outskirts. Village only, no summit.",
    "Places → Bengaluru Outskirts → Nandi Hills approach",
    "Places",
    "Limited",
  ),
  move(
    "walk",
    Footprints,
    "Walk",
    "Explore on foot, sprint, jump or crouch.",
    "Walk",
    "Walk",
  ),
  move(
    "fly",
    Navigation,
    "Fly",
    "Climb above the city or skim the rooftops.",
    "Fly",
    "Fly",
  ),
  move(
    "camera",
    Camera,
    "Switch perspective",
    "Swap between first-person and third-person views.",
    "Camera button or B",
    "Camera",
  ),
  move(
    "altitude",
    Navigation,
    "Choose a flight level",
    "Press 1–4 in flight for street to skyline views.",
    "Fly → Flight level",
  ),
  move(
    "gravity",
    Navigation,
    "Try gravity",
    "Press G in flight to switch between falling and hovering.",
    "Fly → Gravity",
  ),
  move(
    "replay",
    Camera,
    "Replay a camera flight",
    "Save two views under Flight level, then replay or reverse.",
    "Fly → Flight level → Save start view",
  ),
  move(
    "swim",
    Waves,
    "Swim at Agara Lake",
    "Enter the water and swim towards the bank.",
    "Places → Agara Lake · swim",
    "Swim",
  ),
  rides(
    "board",
    CarFront,
    "Ride a nearby vehicle",
    "Board a car or auto within reach while walking.",
    "Walk → Ride nearby car or auto",
    "Ride",
    "Limited",
  ),
  rides(
    "hail",
    CarFront,
    "Hail an auto",
    "Look for Hail auto while walking near a road.",
    "Walk → Hail auto",
    undefined,
    "Limited",
  ),
  rides(
    "destination",
    Route,
    "Choose a stop",
    "Press M during a ride to search or pick a destination.",
    "Ride → Choose destination",
    "Destination",
    "Limited",
  ),
  rides(
    "drive",
    CarFront,
    "Adjust your ride",
    "Use W and S for speed. The driver steers.",
    "Ride → W and S",
    undefined,
    "Limited",
  ),
  rides(
    "exit",
    Footprints,
    "Finish on foot",
    "Exit with J and follow the arrow after drop-off.",
    "Ride → Exit vehicle",
    undefined,
    "Limited",
  ),
  missions(
    "missions",
    Flag,
    "Find missions",
    "Choose a challenge and follow its objectives around the city.",
    "Missions → Missions list",
    "Missions",
  ),
  missions(
    "badges",
    Trophy,
    "Track your discoveries",
    "Review earned badges and activities in Discovery profile.",
    "Missions → Discovery profile",
    "Profile",
  ),
  missions(
    "create",
    Route,
    "Create a mission",
    "Add stops, objectives and a timer in My missions.",
    "Missions → My missions",
    "MyMissions",
  ),
  missions(
    "share",
    Flag,
    "Share a challenge",
    "Export a mission file or import one from a friend.",
    "Missions → My missions",
    "MyMissions",
  ),
  missions(
    "market",
    Flag,
    "Collect a fruit basket",
    "Follow the market mission to a simulated outdoor counter.",
    "Missions → Missions list",
    "Missions",
    "Limited",
  ),
  city(
    "right-of-way",
    Footprints,
    "Watch for right of way",
    "Pause at a crossing and see who gives way.",
    "Places → Quick tours → Service Road · crossing",
    "Places",
  ),
  city(
    "buildings",
    MapPin,
    "Inspect buildings",
    "Enable 3D heights in Fly and select a mapped building.",
    "Fly → City Intelligence → 3D heights",
    "Intelligence",
    "Limited",
  ),
  city(
    "rhythms",
    Clock,
    "Compare city rhythms",
    "Replay street life at rush hour and after dark.",
    "Environment → Street life → Replay",
    "Environment",
  ),
  city(
    "departures",
    TrainFront,
    "Check Yellow Line estimates",
    "View simulated departure times for the city clock.",
    "Environment → Yellow Line",
    "Environment",
    "Limited",
  ),
  city(
    "traffic",
    Users,
    "Watch street life",
    "Visit Service Road for crossings or Outer Ring Road for buses.",
    "Places → Quick tours",
    "Places",
  ),
  city(
    "crowds",
    Users,
    "Change the crowds",
    "Adjust population density and compare weekdays, weekends and holidays.",
    "Environment → Street life",
    "Environment",
  ),
  city(
    "animals",
    PawPrint,
    "Spot animals",
    "Try Park · birds and look for dogs nearby.",
    "Places → Quick tours → Park · birds",
    "Places",
  ),
  city(
    "shops",
    Clock,
    "Watch shops open and close",
    "Visit 27th Main and change the time of day.",
    "Places → Quick tours → 27th Main · shopfronts",
    "Places",
  ),
  city(
    "metro",
    TrainFront,
    "Watch the metro",
    "Try Yellow Line · viaduct for simulated trains during service.",
    "Places → Quick tours → Yellow Line · viaduct",
    "Places",
    "Limited",
  ),
  city(
    "station",
    MapPin,
    "Find metro entrances",
    "Search for Madavara to see mapped gates and walking estimates.",
    "Places → Search → Madavara",
    "Places",
    "Limited",
  ),
  city(
    "construction",
    HardHat,
    "Visit a construction demo",
    "Replay simulated building stages near a demonstration site in Environment.",
    "Places → Quick tours → Demo site → Environment",
    "Places",
    "Limited",
  ),
  sky(
    "clock",
    Clock,
    "Set the city clock",
    "Pick a date and time, pause or speed up time.",
    "Environment → Time controls",
    "Environment",
  ),
  sky(
    "light",
    Sun,
    "Follow the sun",
    "Watch shadows shift from dawn to dusk.",
    "Environment → Time controls",
    "Environment",
  ),
  sky(
    "weather",
    CloudRain,
    "Change the weather",
    "Choose clear skies, clouds, haze or rain.",
    "Environment → Weather",
    "Environment",
  ),
  sky(
    "season",
    Wind,
    "Try another season",
    "Choose a season and adjust the wind.",
    "Environment → Season and Wind",
    "Environment",
  ),
  maps(
    "layers",
    Layers,
    "Compare map layers",
    "Explore building heights, density and simulated traffic.",
    "City Intelligence → Map layer",
    "Intelligence",
  ),
  maps(
    "observations",
    MapPin,
    "Save observations",
    "Inspect a location and save readings in this browser.",
    "City Intelligence → Save observation",
    "Intelligence",
  ),
  music(
    "radio",
    Radio,
    "Listen to Atlas Radio",
    "Browse licensed music and save favourite stations.",
    "Radio → Stations",
    "Radio",
  ),
  music(
    "playlist",
    Music,
    "Explore a station playlist",
    "Skip, shuffle or replay tracks from your recent history.",
    "Radio → Stations → Tracks or Recent",
    "Radio",
  ),
  music(
    "mix",
    Headphones,
    "Mix city sounds",
    "Balance radio volume and street ambience.",
    "Radio → Stations",
    "Radio",
  ),
  music(
    "personal",
    Music,
    "Play your own audio",
    "Choose a file or stream you have permission to play.",
    "Radio → Personal",
    "Personal",
    "Limited",
  ),
  music(
    "fm",
    Radio,
    "Browse the FM dial",
    "Check local frequencies. Guide listings may have no live audio.",
    "Radio → FM",
    "FM",
    "Limited",
  ),
  music(
    "usb",
    Radio,
    "Try a USB receiver",
    "Experimental tuning needs WebUSB, an RTL-SDR and an antenna.",
    "Radio → FM → Optional USB receiver",
    "FM",
    "Limited",
  ),
  setup(
    "controls",
    Compass,
    "Learn the controls",
    "See keyboard shortcuts, mouse gestures and touch controls.",
    "Controls",
    "Controls",
  ),
  setup(
    "settings",
    Settings2,
    "Tune movement and view",
    "Adjust speed, sensitivity, field of view and minimap visibility.",
    "Settings",
    "Settings",
  ),
  setup(
    "quality",
    Settings2,
    "Adjust graphics quality",
    "Choose Auto, Eco or High and check rendering performance.",
    "Environment → Quality",
    "Environment",
  ),
  setup(
    "hud",
    Camera,
    "Hide the controls",
    "Press H for a clear view and again to restore.",
    "Hide controls or H",
  ),
  setup(
    "sources",
    Map,
    "Check world sources",
    "Review map credits and the stories behind construction demos.",
    "Sources",
    "Sources",
  ),
];
