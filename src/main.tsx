import LiveFlightFares from "./LiveFlightFares";
import FlightFares from "./FlightFares";
import {
  sharedClient,
  sharedSession,
  passwordSignIn,
  sharedSignOut,
  asUser,
} from "./shared-account";
import React, { useEffect, useRef, useState, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Plus,
  Navigation,
  Compass,
  MapPin,
  Plane,
  CalendarDays,
  Users,
  Search,
  Sparkles,
  Sun,
  Moon,
  Bookmark,
  Route as RouteIcon,
  Settings,
  Menu,
  X,
  Download,
  ExternalLink,
  Trash2,
  GripVertical,
  LockKeyhole,
  Unlock,
  ChevronDown,
  Check,
  Cloud,
  Wallet,
  Command,
  LocateFixed,
  Heart,
} from "lucide-react";
import type { User } from "oidc-client-ts";
import type { Place, Trip, Expense, Capabilities } from "./types";
import { api, capabilities, findPlaces, saveCloud, configured } from "./api";
import { auth, authConfigured, signOut } from "./auth";
import {
  bookingLinks,
  categories,
  mapsURL,
  routeExport,
  calendarExport,
  totalBudget,
  shareURL,
  parseShared,
  validateTrip,
  safeURL,
} from "./core.mjs";
import "./style.css";
const TripMap = lazy(() => import("./Map"));
const uuid = () => crypto.randomUUID();
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const sydney: Place[] = [
  {
    id: "townhall",
    name: "Town Hall Station, Sydney",
    lat: -33.8733,
    lon: 151.2067,
    source: "Manually curated checkpoint",
  },
  {
    id: "darling",
    name: "Darling Harbour",
    lat: -33.8721,
    lon: 151.1994,
    source: "Manually curated checkpoint",
  },
  {
    id: "barangaroo",
    name: "Barangaroo Reserve",
    lat: -33.8586,
    lon: 151.2014,
    source: "Manually curated checkpoint",
  },
  {
    id: "dawes",
    name: "Dawes Point, Harbour Bridge",
    lat: -33.8523,
    lon: 151.2107,
    source: "Manually curated checkpoint",
  },
];
const emptyTrip = (): Trip => ({
  id: uuid(),
  name: "My next adventure",
  destination: "Sydney",
  start: today(),
  days: 1,
  travellers: 2,
  budget: 500,
  currency: "AUD",
  activities: [],
  places: [],
  route: null,
  expenses: [],
  checklist: [
    "Check travel documents",
    "Confirm bookings and opening hours",
    "Download itinerary",
    "Pack water and sun protection",
  ],
  checked: [],
  journal: "",
  updatedAt: new Date().toISOString(),
});
function loadTrips(): Trip[] {
  try {
    return JSON.parse(localStorage.getItem("pixeltrip-trips") || "[]").filter(
      validateTrip,
    );
  } catch {
    return [];
  }
}
const destinations = [
  {
    name: "Kyoto",
    country: "Japan",
    tag: "A slower kind of adventure",
    image: "photo-1493976040374-85c8e12f0c0e",
    lat: 35.0116,
    lon: 135.7681,
  },
  {
    name: "Queenstown",
    country: "New Zealand",
    tag: "Take the scenic route",
    image: "photo-1469521669194-babb45599def",
    lat: -45.0312,
    lon: 168.6626,
  },
  {
    name: "Sydney",
    country: "Australia",
    tag: "Find wonder close to home",
    image: "photo-1506973035872-a4ec16b8e8d9",
    lat: -33.8688,
    lon: 151.2093,
  },
  {
    name: "Bali",
    country: "Indonesia",
    tag: "A little less ordinary",
    image: "photo-1537996194471-e657df975ab4",
    lat: -8.4095,
    lon: 115.1889,
  },
];
const photo = (id: string, w = 900) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;
function App() {
  const [page, setPage] = useState("discover"),
    [tab, setTab] = useState("plan"),
    [trip, setTrip] = useState<Trip>(emptyTrip),
    [saved, setSaved] = useState<Trip[]>(loadTrips),
    [prompt, setPrompt] = useState(""),
    [query, setQuery] = useState(""),
    [places, setPlaces] = useState<Place[]>([]),
    [busy, setBusy] = useState(""),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [caps, setCaps] = useState<Capabilities | null>(null),
    [weather, setWeather] = useState<any>(null),
    [mode, setMode] = useState("walking"),
    [circular, setCircular] = useState(false),
    [maxDistance, setMaxDistance] = useState(8),
    [category, setCategory] = useState("Flights"),
    [from, setFrom] = useState("Sydney"),
    [end, setEnd] = useState(""),
    [dark, setDark] = useState(
      () => localStorage.getItem("pixeltrip-theme") === "dark",
    ),
    [modal, setModal] = useState(""),
    [palette, setPalette] = useState(""),
    [mobile, setMobile] = useState(false),
    [user, setUser] = useState<User | null>(null),
    [assistant, setAssistant] = useState(false),
    [conversation, setConversation] = useState<string[]>([]),
    [expense, setExpense] = useState({
      label: "",
      amount: "",
      category: "Food",
    }),
    [offer, setOffer] = useState({
      provider: "",
      url: "",
      amount: "",
      currency: "AUD",
      fees: "",
      conditions: "",
    }),
    [offers, setOffers] = useState<any[]>(() => {
      try {
        return JSON.parse(
          localStorage.getItem("pixeltrip-offers") || "[]",
        ).filter(
          (o: any) =>
            o &&
            typeof o.id === "string" &&
            typeof o.provider === "string" &&
            safeURL(o.url) &&
            Number.isFinite(o.amount) &&
            /^[A-Z]{3}$/.test(o.currency) &&
            typeof o.fees === "string" &&
            typeof o.conditions === "string" &&
            typeof o.addedAt === "string",
        );
      } catch {
        return [];
      }
    }),
    [sort, setSort] = useState("recent"),
    [exchange, setExchange] = useState<any>(null),
    [targetCurrency, setTargetCurrency] = useState("USD"),
    [drag, setDrag] = useState<number | null>(null);
  const upload = useRef<HTMLInputElement>(null),
    formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("pixeltrip-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    capabilities()
      .then(setCaps)
      .catch(() => setCaps(null));
    const shared = parseShared(location.hash);
    if (shared) {
      setTrip((t) => ({ ...t, name: shared.name, places: shared.places }));
      setPage("planner");
      setTab("route");
    }
    if (authConfigured) {
      const m = auth();
      if (new URLSearchParams(location.search).has("code"))
        m.signinRedirectCallback()
          .then(setUser)
          .catch((e) => setError(e.message))
          .finally(() => history.replaceState({}, "", location.pathname));
      else m.getUser().then((u) => setUser(u && !u.expired ? u : null));
    }
    if (!authConfigured)
      sharedSession()
        .then(setUser)
        .catch(() => {});
    const {
      data: { subscription },
    } = sharedClient.auth.onAuthStateChange((_event, session) => {
      if (!authConfigured) setUser(asUser(session));
    });
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setModal((m) => (m === "palette" ? "" : "palette"));
      }
      if (e.key === "Escape") {
        setModal("");
        setAssistant(false);
      }
    };
    document.addEventListener("keydown", onKey);
    if ("serviceWorker" in navigator && import.meta.env.PROD)
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    return () => {
      document.removeEventListener("keydown", onKey);
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("pixeltrip-trips", JSON.stringify(saved));
    } catch {
      setError(
        "Device storage is full or unavailable. Export your current trip as JSON to keep a backup.",
      );
    }
  }, [saved]);
  useEffect(() => {
    try {
      localStorage.setItem("pixeltrip-offers", JSON.stringify(offers));
    } catch {
      setError("Device storage is unavailable. Offers could not be saved.");
    }
  }, [offers]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(t);
  }, [message]);
  const update = (patch: Partial<Trip>) =>
    setTrip((t) => ({ ...t, ...patch, updatedAt: new Date().toISOString() }));
  async function run(label: string, task: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await task();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Something went wrong. Try again.",
      );
    } finally {
      setBusy("");
    }
  }
  function go(next: string) {
    setPage(next);
    setMobile(false);
    setError("");
  }
  function save() {
    setSaved((list) => [trip, ...list.filter((t) => t.id !== trip.id)]);
    setMessage("Trip saved on this device.");
  }
  function download(
    name: string,
    content: string,
    type = "application/octet-stream",
  ) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function generate(text = prompt, current = trip) {
    if (!text.trim()) {
      setError("Describe your trip first.");
      return;
    }
    go("planner");
    await run("Finding real places and shaping your plan", async () => {
      const result = await api("/plan", {
        prompt: text,
        destination: current.destination,
        days: current.days,
        start: current.start,
        travellers: current.travellers,
        budget: current.budget,
        currency: current.currency,
        context: conversation.slice(-6),
        locked: current.activities
          .filter((a) => a.locked)
          .map((a) => ({ id: a.place.id, day: a.day, period: a.period })),
      });
      update({
        name: result.name,
        activities: result.activities,
        places: result.places,
        route: null,
      });
      setConversation((c) => [...c, text]);
      setWeather(result.weather);
      setTab("plan");
      setMessage(
        result.planningMode === "map-based"
          ? "Map-based itinerary created. AI generation was unavailable for this request; review each suggestion."
          : "Plan created from mapped places. Check availability before travelling.",
      );
    });
  }
  async function universal() {
    if (!prompt.trim()) return;
    let intent: any = null;
    await run("Understanding your trip", async () => {
      intent = await api("/intent", { prompt });
    });
    if (!intent) return;
    const next = {
      ...trip,
      destination: intent.destination || trip.destination,
      days: intent.days || trip.days,
      start: intent.start || trip.start,
      travellers: intent.travellers || trip.travellers,
    };
    setTrip(next);
    if (intent.from) setFrom(intent.from);
    if (intent.intent === "search") {
      setCategory(
        categories.includes(intent.category) ? intent.category : "Flights",
      );
      go("search");
      return;
    }
    if (intent.intent === "route") {
      go("planner");
      setTab("route");
      await run(
        "Finding places and calculating your day-trip path",
        async () => {
          const result = await api("/plan", {
            prompt,
            destination: next.destination,
            days: 1,
            start: next.start,
            travellers: next.travellers,
            budget: next.budget,
            currency: next.currency,
            locked: [],
          });
          if (result.places.length < 2)
            throw Error(
              "Not enough mapped stops for a route. Search and add checkpoints manually.",
            );
          const path = await api("/route", {
            places: result.places,
            mode: "walking",
            circular: false,
            maxDistance,
          });
          update({
            name: result.name,
            destination: next.destination,
            days: 1,
            activities: result.activities,
            places: result.places,
            route: path,
          });
          setMode("walking");
          setCircular(false);
          setWeather(result.weather);
          setMessage(
            "Day-trip path calculated from mapped locations. Review stops and distance before heading out.",
          );
        },
      );
      return;
    }
    await generate(prompt, next);
  }
  async function searchPlaces(e: React.FormEvent) {
    e.preventDefault();
    await run("Searching locations", async () => {
      const r = await findPlaces(query);
      setPlaces(r.places);
      if (!r.places.length)
        setMessage("No matches. Try a city, address or more specific name.");
    });
  }
  function addPlace(p: Place) {
    if (trip.places.length >= 25) {
      setError("Use up to 25 checkpoints per route.");
      return;
    }
    if (trip.places.some((x) => x.id === p.id)) {
      setMessage("That place is already in your route.");
      return;
    }
    update({ places: [...trip.places, p], route: null });
    setMessage("Checkpoint added.");
  }
  async function route() {
    await run("Calculating paths between checkpoints", async () => {
      if (trip.places.length < 2) throw Error("Add at least two checkpoints.");
      const r = await api("/route", {
        places: trip.places,
        mode,
        circular,
        maxDistance,
      });
      update({ route: r });
    });
  }
  async function getWeather(p?: Place) {
    await run("Loading the forecast", async () => {
      const place = p || trip.places[0];
      if (!place) throw Error("Add a location to check its forecast.");
      setWeather(await api("/weather", { lat: place.lat, lon: place.lon }));
    });
  }
  function reorder(i: number, j: number, type: "places" | "activities") {
    const list = [...trip[type]] as any[];
    if (j < 0 || j >= list.length) return;
    const [item] = list.splice(i, 1);
    list.splice(j, 0, item);
    update({ [type]: list, ...(type === "places" ? { route: null } : {}) });
  }
  function manualActivity(p: Place) {
    update({
      activities: [
        ...trip.activities,
        {
          id: uuid(),
          place: p,
          day: 1,
          period: "Morning",
          note: "Added by you. Verify opening hours and availability.",
          locked: false,
        },
      ],
    });
  }
  const total = totalBudget(trip.expenses),
    money = (amount: number, currency = trip.currency) =>
      new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(
        amount,
      );
  const links = bookingLinks({
    from,
    destination: trip.destination,
    start: trip.start,
    end,
    travellers: trip.travellers,
    category,
  });
  const openLink = (url: string) => {
    const safe = safeURL(url);
    if (safe) window.open(safe, "_blank", "noopener,noreferrer");
  };
  const nav = [
    ["discover", "Discover", Compass],
    ["planner", "Trip planner", RouteIcon],
    ["search", "Travel search", Plane],
    ["saved", "My trips", Bookmark],
  ] as const;
  return (
    <>
      <header className="header">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go("discover");
          }}
        >
          <span className="brand-mark">
            <Navigation size={21} />
          </span>
          pixel<span>trip</span>
          <span className="beta">BETA</span>
        </a>
        <nav aria-label="Main navigation" className={mobile ? "open" : ""}>
          {nav.map(([id, label, Icon]) => (
            <button
              key={id}
              className={page === id ? "nav active" : "nav"}
              onClick={() => go(id)}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>
        <div className="header-actions">
          <button
            className="icon desktop"
            aria-label="Open command palette"
            onClick={() => setModal("palette")}
          >
            <Command size={18} />
          </button>
          <button
            className="icon"
            aria-label="Toggle colour theme"
            onClick={() => setDark(!dark)}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            className="account"
            onClick={() =>
              run("Connecting PixelID", async () => {
                if (user) {
                  setModal("account");
                  return;
                }
                if (authConfigured) await auth().signinRedirect();
                else setModal("login");
              })
            }
          >
            {user ? "My account" : "Sign in"}
            <ArrowUpRight size={14} />
          </button>
          <button
            className="icon mobile"
            aria-label="Toggle navigation"
            onClick={() => setMobile(!mobile)}
          >
            <Menu size={21} />
          </button>
        </div>
      </header>
      <main>
        {error && (
          <div className="notice error" role="alert">
            <span>{error}</span>
            <button
              className="icon"
              aria-label="Dismiss error"
              onClick={() => setError("")}
            >
              <X size={18} />
            </button>
          </div>
        )}
        {page === "discover" && (
          <>
            <section className="hero">
              <div className="hero-photo" />
              <div className="hero-shade" />
              <div className="hero-content">
                <div className="eyebrow">
                  <span /> LESS PLANNING. MORE LIVING.
                </div>
                <h1>
                  Your next adventure.
                  <br />
                  <em>All in one place.</em>
                </h1>
                <p>
                  Anywhere. Any budget. One plan.
                  <br />
                  Make the most of the journey, from the first idea to the last
                  stop.
                </p>
                <form
                  className="universal"
                  onSubmit={(e) => {
                    e.preventDefault();
                    universal();
                  }}
                >
                  <Sparkles size={22} />
                  <input
                    aria-label="Describe your trip"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="A week in Japan, or a sunset walk around Sydney…"
                    maxLength={2000}
                  />
                  <button className="primary" disabled={!!busy} type="submit">
                    Let’s plan it <ArrowRight size={17} />
                  </button>
                </form>
                <div className="suggestions">
                  A LITTLE INSPIRATION{" "}
                  <button
                    onClick={() => {
                      setPrompt(
                        "A scenic evening walk around Sydney with waterfront views and food stops",
                      );
                      update({ destination: "Sydney", days: 1 });
                      go("planner");
                      setTab("route");
                    }}
                  >
                    A scenic city walk <ArrowUpRight size={13} />
                  </button>
                  <button
                    onClick={() => {
                      setPrompt(
                        "A relaxed seven-day Kyoto holiday with temples, gardens and local food",
                      );
                      update({ destination: "Kyoto", days: 7 });
                      go("planner");
                    }}
                  >
                    7 days in Japan <ArrowUpRight size={13} />
                  </button>
                  <button
                    onClick={() => {
                      go("search");
                      setCategory("Hotels");
                    }}
                  >
                    A weekend escape <ArrowUpRight size={13} />
                  </button>
                </div>
              </div>
              <div className="photo-caption">
                <MapPin size={14} /> A different perspective{" "}
                <span>↓ Find your next escape</span>
              </div>
            </section>
            <section className="intro-strip">
              <div>
                <span className="tiny-icon">
                  <Sparkles size={20} />
                </span>
                <div>
                  <strong>A trip that feels like you</strong>
                  <small>
                    Tell us what you love. Shape the rest as you go.
                  </small>
                </div>
              </div>
              <div>
                <span className="tiny-icon">
                  <RouteIcon size={20} />
                </span>
                <div>
                  <strong>Every stop, connected</strong>
                  <small>
                    Real places. Thoughtful routes. Room to explore.
                  </small>
                </div>
              </div>
              <div>
                <span className="tiny-icon">
                  <Wallet size={20} />
                </span>
                <div>
                  <strong>Your budget, in the picture</strong>
                  <small>
                    Keep the details together, without the guesswork.
                  </small>
                </div>
              </div>
            </section>
            <section className="section">
              <div className="section-heading">
                <div>
                  <div className="eyebrow purple">GO SOMEWHERE GOOD</div>
                  <h2>A little inspiration goes a long way.</h2>
                  <p>
                    For your next big adventure. Or just your next free
                    afternoon.
                  </p>
                </div>
                <button
                  className="text-button"
                  onClick={() => {
                    go("explore");
                  }}
                >
                  Explore anywhere <ArrowUpRight size={17} />
                </button>
              </div>
              <div className="destination-grid">
                {destinations.map((d, i) => (
                  <article className="destination" key={d.name}>
                    <button
                      className="destination-image"
                      style={{ backgroundImage: `url(${photo(d.image)})` }}
                      aria-label={`Plan a trip to ${d.name}`}
                      onClick={() => {
                        update({
                          name: `Exploring ${d.name}`,
                          destination: d.name,
                          places: [
                            {
                              id: d.name,
                              name: d.name,
                              lat: d.lat,
                              lon: d.lon,
                            },
                          ],
                          route: null,
                        });
                        go("planner");
                      }}
                    >
                      <span className="image-tag">
                        {i === 2
                          ? "CLOSE TO HOME"
                          : i === 0
                            ? "CULTURE & QUIET"
                            : i === 1
                              ? "THE GREAT OUTDOORS"
                              : "ISLAND TIME"}
                      </span>
                      <span className="image-arrow">
                        <ArrowUpRight size={20} />
                      </span>
                    </button>
                    <div className="destination-title">
                      <h3>{d.name}</h3>
                      <small>{d.country}</small>
                    </div>
                    <p>{d.tag}</p>
                  </article>
                ))}
              </div>
            </section>
            <section className="route-feature">
              <div className="route-art">
                <span className="route-pill">
                  <RouteIcon size={16} /> YOUR AFTERNOON, REIMAGINED
                </span>
                <div className="route-stops">
                  {[
                    "Town Hall",
                    "Darling Harbour",
                    "Barangaroo Reserve",
                    "Harbour Bridge",
                  ].map((s, i) => (
                    <div key={s}>
                      <b>{i + 1}</b>
                      <span>{s}</span>
                      {i === 2 && <small>A moment by the water</small>}
                    </div>
                  ))}
                </div>
                <span className="route-art-note">
                  Sydney harbour walk · 4 checkpoints
                </span>
              </div>
              <div className="route-feature-copy">
                <div className="eyebrow purple">
                  THE JOURNEY IS THE GOOD PART
                </div>
                <h2>
                  Less backtracking.
                  <br />
                  More “look at that.”
                </h2>
                <p>
                  Turn a free afternoon into a route worth taking. Add your
                  must-sees, find your way between them, and take the plan with
                  you.
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    update({
                      name: "Sydney harbour afternoon",
                      destination: "Sydney",
                      places: sydney,
                      route: null,
                    });
                    go("planner");
                    setTab("route");
                  }}
                >
                  Plan a day out <ArrowRight size={17} />
                </button>
                <small>Walking, cycling, driving — your pace, your plan.</small>
              </div>
            </section>
            <section className="closing">
              <Navigation size={27} />
              <h2>Good trips start with a little curiosity.</h2>
              <p>Where will yours take you?</p>
              <button
                className="text-button"
                onClick={() => {
                  go("planner");
                }}
              >
                Start exploring <ArrowRight size={17} />
              </button>
            </section>
          </>
        )}
        {page === "planner" && (
          <div className="workspace">
            <div className="workspace-heading">
              <div>
                <div className="eyebrow purple">MAKE IT YOURS</div>
                <input
                  className="trip-title"
                  aria-label="Trip name"
                  value={trip.name}
                  maxLength={150}
                  onChange={(e) => update({ name: e.target.value })}
                />
                <p>Your ideas, your stops, your pace.</p>
              </div>
              <div className="actions">
                <button className="secondary" onClick={save}>
                  <Bookmark size={16} /> Save trip
                </button>
                <button
                  className="secondary"
                  onClick={() => setModal("export")}
                >
                  <Download size={16} /> Export & share
                </button>
              </div>
            </div>
            <div className="workspace-tabs">
              {[
                ["plan", "Itinerary", CalendarDays],
                ["route", "Route builder", RouteIcon],
                ["budget", "Budget", Wallet],
                ["details", "Checklist & journal", Check],
              ].map(([id, label, Icon]: any) => (
                <button
                  key={id}
                  className={tab === id ? "active" : ""}
                  onClick={() => setTab(id)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
            <div className="workspace-grid">
              <section className="planner-panel">
                <div className="trip-fields">
                  <label>
                    Destination
                    <input
                      value={trip.destination}
                      onChange={(e) => {
                        update({ destination: e.target.value });
                        setWeather(null);
                      }}
                      maxLength={120}
                    />
                  </label>
                  <label>
                    Start date
                    <input
                      type="date"
                      value={trip.start}
                      onChange={(e) => {
                        update({ start: e.target.value });
                        setWeather(null);
                      }}
                    />
                  </label>
                  <label>
                    Days
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={trip.days}
                      onChange={(e) =>
                        update({
                          days: Math.max(1, Math.min(30, +e.target.value)),
                          activities: trip.activities.map((a) => ({
                            ...a,
                            day: Math.min(
                              a.day,
                              Math.max(1, Math.min(30, +e.target.value)),
                            ),
                          })),
                        })
                      }
                    />
                  </label>
                  <label>
                    Travellers
                    <input
                      type="number"
                      min="1"
                      max="30"
                      value={trip.travellers}
                      onChange={(e) =>
                        update({
                          travellers: Math.max(
                            1,
                            Math.min(30, +e.target.value),
                          ),
                        })
                      }
                    />
                  </label>
                </div>
                {tab === "plan" && (
                  <>
                    <form
                      className="plan-form"
                      ref={formRef}
                      onSubmit={(e) => {
                        e.preventDefault();
                        generate();
                      }}
                    >
                      <label>
                        What does your ideal trip look like?
                        <textarea
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                          maxLength={2000}
                          placeholder="Interests, pace, food, accessibility, must-see places…"
                          required
                        />
                      </label>
                      <button className="primary" disabled={!!busy}>
                        <Sparkles size={16} />
                        {trip.activities.length
                          ? "Refine my plan"
                          : "Create my itinerary"}
                      </button>
                      <small>
                        Suggestions use mapped places. Prices and availability
                        are never invented.
                      </small>
                    </form>
                    {trip.activities.length === 0 ? (
                      <div className="empty">
                        <CalendarDays size={30} />
                        <h3>A little space for possibility.</h3>
                        <p>
                          Generate a plan, or add real places in the route
                          builder and place them in your itinerary.
                        </p>
                        <button
                          className="text-button"
                          onClick={() => setTab("route")}
                        >
                          Add your first stop <ArrowRight size={16} />
                        </button>
                      </div>
                    ) : (
                      Array.from({ length: trip.days }, (_, i) => (
                        <div className="day" key={i}>
                          <div className="day-heading">
                            <span>DAY {i + 1}</span>
                            <h3>
                              {new Date(
                                new Date(trip.start + "T12:00:00").getTime() +
                                  i * 86400000,
                              ).toLocaleDateString("en-AU", {
                                weekday: "long",
                                month: "short",
                                day: "numeric",
                              })}
                            </h3>
                          </div>
                          {trip.activities.map(
                            (a, index) =>
                              a.day === i + 1 && (
                                <article
                                  className="activity"
                                  key={a.id}
                                  draggable
                                  onDragStart={() => setDrag(index)}
                                  onDragOver={(e) => e.preventDefault()}
                                  onDrop={() => {
                                    if (drag !== null)
                                      reorder(drag, index, "activities");
                                    setDrag(null);
                                  }}
                                >
                                  <div className="activity-number">
                                    {index + 1}
                                  </div>
                                  <div className="activity-body">
                                    <div className="activity-period">
                                      <select
                                        aria-label={`Day for ${a.place.name}`}
                                        value={a.day}
                                        onChange={(e) =>
                                          update({
                                            activities: trip.activities.map(
                                              (x) =>
                                                x.id === a.id
                                                  ? {
                                                      ...x,
                                                      day: +e.target.value,
                                                    }
                                                  : x,
                                            ),
                                          })
                                        }
                                      >
                                        {Array.from(
                                          { length: trip.days },
                                          (_, j) => (
                                            <option key={j} value={j + 1}>
                                              Day {j + 1}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                      <select
                                        aria-label={`Time for ${a.place.name}`}
                                        value={a.period}
                                        onChange={(e) =>
                                          update({
                                            activities: trip.activities.map(
                                              (x) =>
                                                x.id === a.id
                                                  ? {
                                                      ...x,
                                                      period: e.target.value,
                                                    }
                                                  : x,
                                            ),
                                          })
                                        }
                                      >
                                        {[
                                          "Morning",
                                          "Afternoon",
                                          "Evening",
                                        ].map((t) => (
                                          <option key={t}>{t}</option>
                                        ))}
                                      </select>
                                    </div>
                                    <h4>{a.place.name}</h4>
                                    <p>{a.note}</p>
                                    <a
                                      href={`https://www.openstreetmap.org/?mlat=${a.place.lat}&mlon=${a.place.lon}#map=17/${a.place.lat}/${a.place.lon}`}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      View mapped location{" "}
                                      <ArrowUpRight size={12} />
                                    </a>
                                    <small>
                                      {a.place.openingHours
                                        ? `OSM hours (unverified): ${a.place.openingHours}`
                                        : "Opening hours and booking availability not verified."}
                                    </small>
                                    <div className="actions compact">
                                      <button
                                        className="icon"
                                        aria-label={`Move ${a.place.name} up`}
                                        onClick={() =>
                                          reorder(
                                            index,
                                            index - 1,
                                            "activities",
                                          )
                                        }
                                      >
                                        ↑
                                      </button>
                                      <button
                                        className="icon"
                                        aria-label={`Move ${a.place.name} down`}
                                        onClick={() =>
                                          reorder(
                                            index,
                                            index + 1,
                                            "activities",
                                          )
                                        }
                                      >
                                        ↓
                                      </button>
                                      <button
                                        className="icon"
                                        aria-label={`${a.locked ? "Unlock" : "Lock"} ${a.place.name}`}
                                        onClick={() =>
                                          update({
                                            activities: trip.activities.map(
                                              (x) =>
                                                x.id === a.id
                                                  ? { ...x, locked: !x.locked }
                                                  : x,
                                            ),
                                          })
                                        }
                                      >
                                        {a.locked ? (
                                          <LockKeyhole size={14} />
                                        ) : (
                                          <Unlock size={14} />
                                        )}
                                      </button>
                                      <button
                                        className="icon"
                                        aria-label={`Remove ${a.place.name}`}
                                        onClick={() =>
                                          update({
                                            activities: trip.activities.filter(
                                              (x) => x.id !== a.id,
                                            ),
                                          })
                                        }
                                      >
                                        <Trash2 size={14} />
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              ),
                          )}
                        </div>
                      ))
                    )}
                  </>
                )}
                {tab === "route" && (
                  <>
                    <div className="panel-heading">
                      <h3>Connect the good bits.</h3>
                      <p>Add checkpoints, then calculate an actual path.</p>
                    </div>
                    <form onSubmit={searchPlaces} className="inline-form">
                      <input
                        aria-label="Search for a location"
                        placeholder="Search a place or address"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        minLength={2}
                        maxLength={150}
                        required
                      />
                      <button
                        className="primary"
                        aria-label="Search locations"
                        disabled={!!busy}
                      >
                        <Search size={17} />
                      </button>
                    </form>
                    {places.length > 0 && (
                      <div className="place-results">
                        {places.map((p) => (
                          <button key={p.id} onClick={() => addPlace(p)}>
                            <MapPin size={16} />
                            <span>
                              {p.name}
                              <small>{p.source}</small>
                            </span>
                            <Plus size={16} />
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="route-controls">
                      <label>
                        Travel mode
                        <select
                          value={mode}
                          onChange={(e) => {
                            setMode(e.target.value);
                            update({ route: null });
                          }}
                        >
                          {["walking", "running", "cycling", "driving"].map(
                            (m) => (
                              <option key={m}>{m}</option>
                            ),
                          )}
                        </select>
                      </label>
                      <label>
                        Distance limit (km)
                        <input
                          type="number"
                          min="1"
                          max="200"
                          value={maxDistance}
                          onChange={(e) =>
                            setMaxDistance(
                              Math.max(1, Math.min(200, +e.target.value)),
                            )
                          }
                        />
                      </label>
                    </div>
                    <label className="checkbox">
                      <input
                        type="checkbox"
                        checked={circular}
                        onChange={(e) => {
                          setCircular(e.target.checked);
                          update({ route: null });
                        }}
                      />{" "}
                      Return to the first checkpoint
                    </label>
                    <div className="stop-list">
                      {trip.places.map((p, i) => (
                        <div
                          className="stop"
                          key={p.id}
                          draggable
                          onDragStart={() => setDrag(i)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (drag !== null) reorder(drag, i, "places");
                            setDrag(null);
                          }}
                        >
                          <span className="stop-index">{i + 1}</span>
                          <span className="stop-name">
                            {p.name}
                            <small>{p.source || "Shared checkpoint"}</small>
                          </span>
                          <div className="stop-actions">
                            <button
                              className="icon"
                              aria-label={`Move ${p.name} up`}
                              onClick={() => reorder(i, i - 1, "places")}
                            >
                              ↑
                            </button>
                            <button
                              className="icon"
                              aria-label={`Move ${p.name} down`}
                              onClick={() => reorder(i, i + 1, "places")}
                            >
                              ↓
                            </button>
                            <button
                              className="icon"
                              aria-label={`Add ${p.name} to itinerary`}
                              onClick={() => manualActivity(p)}
                            >
                              <CalendarDays size={14} />
                            </button>
                            <button
                              className="icon"
                              aria-label={`Remove checkpoint ${p.name}`}
                              onClick={() =>
                                update({
                                  places: trip.places.filter((_, j) => j !== i),
                                  route: null,
                                })
                              }
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="actions">
                      <button
                        className="primary"
                        disabled={!!busy || trip.places.length < 2}
                        onClick={route}
                      >
                        <RouteIcon size={17} /> Calculate route
                      </button>
                      <a
                        className="secondary"
                        href={mapsURL(
                          circular && trip.places.length
                            ? [...trip.places, trip.places[0]]
                            : trip.places,
                          mode === "cycling" ? "bicycling" : mode,
                        )}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Google Maps <ExternalLink size={14} />
                      </a>
                    </div>
                    {trip.route && (
                      <div className="route-summary">
                        <div>
                          <strong>
                            {(trip.route.distance / 1000).toFixed(2)} km
                          </strong>
                          <small>Path distance</small>
                        </div>
                        <div>
                          <strong>
                            {Math.round(trip.route.duration / 60)} min
                          </strong>
                          <small>Routing estimate</small>
                        </div>
                        <p>
                          {trip.route.provider} ·{" "}
                          {new Date(trip.route.checkedAt).toLocaleString()}
                          {trip.route.distance > maxDistance * 1000 && (
                            <b className="warning">
                              {" "}
                              Exceeds your distance limit. Remove a stop to
                              shorten the route.
                            </b>
                          )}
                        </p>
                      </div>
                    )}
                    <div className="hint">
                      <p>Start with a Sydney harbour afternoon?</p>
                      <button
                        className="text-button"
                        onClick={() =>
                          update({
                            places: sydney,
                            name: "Sydney harbour afternoon",
                            route: null,
                          })
                        }
                      >
                        Use these four checkpoints <ArrowRight size={15} />
                      </button>
                    </div>
                    <details>
                      <summary>Add coordinates manually</summary>
                      <form
                        className="manual-location"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          addPlace({
                            id: uuid(),
                            name: String(f.get("name")),
                            lat: Number(f.get("lat")),
                            lon: Number(f.get("lon")),
                            source: "Entered by you",
                          });
                          e.currentTarget.reset();
                        }}
                      >
                        <input
                          name="name"
                          aria-label="Place name"
                          placeholder="Place name"
                          required
                          maxLength={150}
                        />
                        <input
                          name="lat"
                          aria-label="Latitude"
                          placeholder="Latitude"
                          type="number"
                          step="any"
                          min="-90"
                          max="90"
                          required
                        />
                        <input
                          name="lon"
                          aria-label="Longitude"
                          placeholder="Longitude"
                          type="number"
                          step="any"
                          min="-180"
                          max="180"
                          required
                        />
                        <button className="secondary">Add checkpoint</button>
                      </form>
                    </details>
                    <p className="fine">
                      Routes are calculated only when the routing provider is
                      connected. Google Maps can calculate directions
                      externally. Accessibility and seasonal conditions need
                      local confirmation.
                    </p>
                  </>
                )}
                {tab === "budget" && (
                  <>
                    <div className="budget-total">
                      <small>YOUR TRIP, ADDED UP</small>
                      <strong>{money(total)}</strong>
                      <p>
                        {money(total / trip.travellers)} per person ·{" "}
                        {trip.travellers} travellers
                      </p>
                      <progress
                        value={Math.min(total, trip.budget)}
                        max={trip.budget || 1}
                      />
                      <span>
                        {money(trip.budget)} budget{" "}
                        {total > trip.budget
                          ? `· ${money(total - trip.budget)} over budget`
                          : ""}
                      </span>
                    </div>
                    <div className="route-controls">
                      <label>
                        Total budget
                        <input
                          type="number"
                          min="0"
                          max="10000000"
                          value={trip.budget}
                          onChange={(e) =>
                            update({ budget: Math.max(0, +e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        Currency
                        <select
                          value={trip.currency}
                          onChange={(e) => {
                            if (trip.expenses.length) {
                              setError(
                                "Remove existing expenses before changing the ledger currency. Use conversion below for a display estimate.",
                              );
                              return;
                            }
                            update({ currency: e.target.value });
                          }}
                        >
                          {[
                            "AUD",
                            "USD",
                            "EUR",
                            "GBP",
                            "JPY",
                            "NZD",
                            "CAD",
                            "SGD",
                            "IDR",
                          ].map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <form
                      className="expense-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        update({
                          expenses: [
                            ...trip.expenses,
                            {
                              id: uuid(),
                              label: expense.label,
                              amount: +expense.amount,
                              category: expense.category,
                              source: "manual",
                              currency: trip.currency,
                            },
                          ],
                        });
                        setExpense({ ...expense, label: "", amount: "" });
                      }}
                    >
                      <input
                        placeholder="Expense name"
                        aria-label="Expense name"
                        value={expense.label}
                        onChange={(e) =>
                          setExpense({ ...expense, label: e.target.value })
                        }
                        maxLength={100}
                        required
                      />
                      <input
                        placeholder="Amount"
                        aria-label="Expense amount"
                        type="number"
                        min="0"
                        max="10000000"
                        step="0.01"
                        value={expense.amount}
                        onChange={(e) =>
                          setExpense({ ...expense, amount: e.target.value })
                        }
                        required
                      />
                      <select
                        aria-label="Expense category"
                        value={expense.category}
                        onChange={(e) =>
                          setExpense({ ...expense, category: e.target.value })
                        }
                      >
                        {[
                          "Flights",
                          "Accommodation",
                          "Transport",
                          "Food",
                          "Activities",
                          "Parking",
                          "Emergency",
                          "Other",
                        ].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                      <button className="primary">
                        <Plus size={16} /> Add expense
                      </button>
                    </form>
                    <div className="expense-list">
                      {trip.expenses.map((e) => (
                        <div key={e.id}>
                          <span>
                            {e.label}
                            <small>{e.category} · entered by you</small>
                          </span>
                          <strong>{money(e.amount)}</strong>
                          <button
                            className="icon"
                            aria-label={`Delete expense ${e.label}`}
                            onClick={() =>
                              update({
                                expenses: trip.expenses.filter(
                                  (x) => x.id !== e.id,
                                ),
                              })
                            }
                          >
                            <X size={15} />
                          </button>
                        </div>
                      ))}
                    </div>
                    {total > trip.budget && (
                      <div className="hint">
                        <strong>Make some room in the budget.</strong>
                        <p>
                          Review your largest expenses, compare dates and
                          accommodation, or replace a paid stop with a free
                          activity. Savings depend on verified offers.
                        </p>
                      </div>
                    )}
                    <div className="conversion">
                      <h3>See it in another currency</h3>
                      <select
                        aria-label="Convert to currency"
                        value={targetCurrency}
                        onChange={(e) => setTargetCurrency(e.target.value)}
                      >
                        {[
                          "USD",
                          "AUD",
                          "EUR",
                          "GBP",
                          "JPY",
                          "NZD",
                          "CAD",
                          "SGD",
                        ].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                      <button
                        className="secondary"
                        disabled={!!busy}
                        onClick={() =>
                          run("Checking exchange rates", async () =>
                            setExchange(
                              await api("/currency", {
                                from: trip.currency,
                                to: targetCurrency,
                                amount: total,
                              }),
                            ),
                          )
                        }
                      >
                        Convert total
                      </button>
                      {exchange && (
                        <p>
                          {money(exchange.amount, exchange.currency)} ·
                          indicative ECB rate, {exchange.date}. Card and
                          provider fees excluded.
                        </p>
                      )}
                    </div>
                  </>
                )}
                {tab === "details" && (
                  <>
                    <h3>A little preparation goes a long way.</h3>
                    <div className="checklist">
                      {trip.checklist.map((c, i) => (
                        <label className="checkbox" key={i}>
                          <input
                            type="checkbox"
                            checked={trip.checked.includes(c)}
                            onChange={(e) =>
                              update({
                                checked: e.target.checked
                                  ? [...trip.checked, c]
                                  : trip.checked.filter((x) => x !== c),
                              })
                            }
                          />
                          {c}
                          <button
                            className="icon"
                            aria-label={`Remove checklist item ${c}`}
                            onClick={() =>
                              update({
                                checklist: trip.checklist.filter(
                                  (_, j) => j !== i,
                                ),
                                checked: trip.checked.filter((x) => x !== c),
                              })
                            }
                          >
                            <X size={13} />
                          </button>
                        </label>
                      ))}
                    </div>
                    <form
                      className="inline-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        update({
                          checklist: [...trip.checklist, String(f.get("item"))],
                        });
                        e.currentTarget.reset();
                      }}
                    >
                      <input
                        name="item"
                        aria-label="New checklist item"
                        placeholder="Add something to remember"
                        maxLength={150}
                        required
                      />
                      <button className="secondary">
                        <Plus size={17} />
                      </button>
                    </form>
                    <label className="journal">
                      Travel journal
                      <textarea
                        value={trip.journal}
                        onChange={(e) => update({ journal: e.target.value })}
                        placeholder="The details you want to remember…"
                        maxLength={10000}
                      />
                    </label>
                    <p className="fine">
                      Save your trip to keep these notes on this device. Export
                      JSON for a backup.
                    </p>
                  </>
                )}
              </section>
              <aside className="map-panel">
                <div className="map-top">
                  <span>
                    <span className="live-dot" /> YOUR WORLD, CONNECTED
                  </span>
                  <button
                    className="icon"
                    aria-label="Use my current location"
                    onClick={() => {
                      navigator.geolocation?.getCurrentPosition(
                        (p) =>
                          addPlace({
                            id: uuid(),
                            name: "My location",
                            lat: p.coords.latitude,
                            lon: p.coords.longitude,
                            source: "Device location",
                          }),
                        () =>
                          setError(
                            "Location access was unavailable. Search or enter a location instead.",
                          ),
                      );
                    }}
                  >
                    <LocateFixed size={17} />
                  </button>
                </div>
                <Suspense fallback={<div className="skeleton map" />}>
                  <TripMap places={trip.places} route={trip.route} />
                </Suspense>
                <div className="map-bottom">
                  <span>
                    <MapPin size={14} /> {trip.places.length} checkpoints
                  </span>
                  <span>
                    {trip.route
                      ? "Calculated path"
                      : "Add stops to see them here"}
                  </span>
                </div>
                <div className="weather">
                  <div className="weather-title">
                    <h3>
                      <Sun size={18} /> A look at the weather
                    </h3>
                    <button
                      className="text-button"
                      onClick={() => getWeather()}
                      disabled={!!busy}
                    >
                      Refresh
                    </button>
                  </div>
                  {weather ? (
                    <>
                      <div className="weather-now">
                        <strong>
                          {Math.round(weather.current.temperature_2m)}°
                        </strong>
                        <span>
                          {weather.timezone}
                          <small>Current · {weather.current.time}</small>
                        </span>
                      </div>
                      <div className="weather-days">
                        {weather.daily.time
                          .slice(0, 5)
                          .map((date: string, i: number) => (
                            <div key={date}>
                              <small>
                                {new Date(
                                  date + "T12:00:00",
                                ).toLocaleDateString("en-AU", {
                                  weekday: "short",
                                })}
                              </small>
                              <Sun size={17} />
                              <strong>
                                {Math.round(
                                  weather.daily.temperature_2m_max[i],
                                )}
                                °
                              </strong>
                              <small>
                                {weather.daily.precipitation_probability_max[i]}
                                % rain
                              </small>
                            </div>
                          ))}
                      </div>
                      <p className="fine">
                        Next 7 days, not necessarily your travel dates. Sunrise{" "}
                        {weather.daily.sunrise[0]?.split("T")[1]} · Sunset{" "}
                        {weather.daily.sunset[0]?.split("T")[1]} · UV max{" "}
                        {weather.daily.uv_index_max[0]}.{" "}
                        <a
                          href="https://open-meteo.com/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open-Meteo
                        </a>
                      </p>
                    </>
                  ) : (
                    <p>
                      Add a checkpoint and refresh for a real forecast.
                      Forecasts are unavailable offline.
                    </p>
                  )}
                </div>
                <div className="service-note">
                  <Cloud size={16} />
                  <span>
                    {caps
                      ? `${caps.ai ? "AI key configured" : "AI awaiting key"} · ${caps.routing ? (configured ? "Routing connected" : "Public routing available") : "Routing unavailable"}`
                      : "Public maps, routing, weather and local trip storage available"}
                    <button
                      className="text-button"
                      onClick={() => setModal("services")}
                    >
                      Service details <ArrowUpRight size={12} />
                    </button>
                  </span>
                </div>
              </aside>
            </div>
          </div>
        )}
        {page === "search" && (
          <section className="section search-page">
            <div className="eyebrow purple">FIND YOUR WAY THERE</div>
            <h1>
              All the possibilities.
              <br />
              <em>A little less tab-hopping.</em>
            </h1>
            <p>
              Search trusted travel providers. Check the final price and
              conditions on their site.
            </p>
            <div className="category-tabs">
              {categories.map((c) => (
                <button
                  key={c}
                  className={category === c ? "active" : ""}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="search-fields">
              <label>
                From
                <input
                  value={from}
                  maxLength={120}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                Destination
                <input
                  value={trip.destination}
                  maxLength={120}
                  onChange={(e) => update({ destination: e.target.value })}
                />
              </label>
              <label>
                Departure / check-in
                <input
                  type="date"
                  value={trip.start}
                  onChange={(e) => update({ start: e.target.value })}
                />
              </label>
              <label>
                Return / check-out
                <input
                  type="date"
                  value={end}
                  min={trip.start}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
              <label>
                Travellers
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={trip.travellers}
                  onChange={(e) =>
                    update({
                      travellers: Math.max(1, Math.min(30, +e.target.value)),
                    })
                  }
                />
              </label>
            </div>
            {category === "Flights" && (
              <>
                <LiveFlightFares />
                <FlightFares />
              </>
            )}
            <div className="provider-grid">
              {links.map((l: any) => (
                <article className="provider" key={l.name}>
                  <span className="tiny-icon">
                    <Plane size={20} />
                  </span>
                  <h3>{l.name}</h3>
                  <span className="badge">External provider search</span>
                  <p>
                    {l.name.startsWith("Skyscanner")
                      ? "Enter your trip details on Skyscanner. This link opens their search page."
                      : "Search details are included where supported. Confirm dates and travellers on arrival."}
                  </p>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="primary"
                  >
                    Search provider <ArrowUpRight size={16} />
                  </a>
                </article>
              ))}
            </div>
            <div className="notice">
              <span>
                Compare current offers on the provider’s site. Flexible dates,
                baggage, amenities and availability filters are available on
                provider sites. PixelTrip does not claim a cheapest offer
                without verified price data.
              </span>
            </div>
            <div className="section-heading">
              <div>
                <h2>Your comparison shortlist</h2>
                <p>
                  Bring back an offer you found. Imported amounts remain
                  unverified.
                </p>
              </div>
              <button className="secondary" onClick={() => setModal("offer")}>
                <Plus size={16} /> Add an offer
              </button>
            </div>
            <select
              aria-label="Sort offers"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recent">Most recently added</option>
              <option value="price">Amount (within each currency)</option>
            </select>
            <div className="offer-list">
              {[...offers]
                .sort((a, b) =>
                  sort === "price"
                    ? a.currency.localeCompare(b.currency) ||
                      a.amount - b.amount
                    : b.addedAt.localeCompare(a.addedAt),
                )
                .map((o) => (
                  <article className="provider" key={o.id}>
                    <span className="badge">
                      Manually imported · unverified
                    </span>
                    <h3>{o.provider}</h3>
                    <strong>{money(o.amount, o.currency)}</strong>
                    <p>
                      Fees: {o.fees || "Unknown"}
                      <br />
                      Conditions: {o.conditions || "Not provided"}
                    </p>
                    <small>
                      Added {new Date(o.addedAt).toLocaleString()} · not
                      provider-checked
                    </small>
                    <div className="actions">
                      <button
                        className="text-button"
                        onClick={() => openLink(o.url)}
                      >
                        View offer <ArrowUpRight size={14} />
                      </button>
                      <button
                        className="icon"
                        aria-label={`Remove offer ${o.provider}`}
                        onClick={() =>
                          setOffers(offers.filter((x) => x.id !== o.id))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}
            </div>
          </section>
        )}
        {page === "saved" && (
          <section className="section">
            <div className="section-heading">
              <div>
                <div className="eyebrow purple">YOUR PLANS, TOGETHER</div>
                <h1>Good things ahead.</h1>
                <p>
                  Trips saved on this device. Sign in with your PixelID account
                  to upload or load private cloud trips.
                </p>
              </div>
              <div className="actions">
                <button
                  className="secondary"
                  onClick={() => upload.current?.click()}
                >
                  <Download size={16} /> Import JSON
                </button>
                <button
                  className="primary"
                  onClick={() => {
                    setTrip(emptyTrip());
                    go("planner");
                  }}
                >
                  New trip <Plus size={17} />
                </button>
              </div>
            </div>
            <input
              ref={upload}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) =>
                run("Importing trip", async () => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 2000000)
                    throw Error("Trip file must be smaller than 2 MB.");
                  const t = JSON.parse(await file.text());
                  if (!validateTrip(t))
                    throw Error("This is not a valid PixelTrip backup.");
                  const imported = { ...t, id: uuid() };
                  setSaved((s) => [imported, ...s]);
                  setTrip(imported);
                  setMessage("Trip imported.");
                  e.target.value = "";
                })
              }
            />
            {!saved.length ? (
              <div className="empty">
                <Bookmark size={32} />
                <h3>Your next adventure belongs here.</h3>
                <p>Save an itinerary or route to come back to it later.</p>
                <button className="primary" onClick={() => go("planner")}>
                  Create a trip <ArrowRight size={16} />
                </button>
              </div>
            ) : (
              <div className="saved-grid">
                {saved.map((t) => (
                  <article className="saved-card" key={t.id}>
                    <div className="saved-art">
                      <Navigation size={40} />
                      <span>{t.destination}</span>
                    </div>
                    <div className="saved-body">
                      <small>
                        {t.days} DAY{t.days > 1 ? "S" : ""} · {t.travellers}{" "}
                        TRAVELLERS
                      </small>
                      <h3>{t.name}</h3>
                      <p>
                        {t.start} · {t.places.length} stops
                      </p>
                      <div className="actions">
                        <button
                          className="text-button"
                          onClick={() => {
                            setTrip(t);
                            go("planner");
                          }}
                        >
                          Open trip <ArrowRight size={16} />
                        </button>
                        <button
                          className="icon"
                          aria-label={`Delete saved trip ${t.name}`}
                          onClick={() => {
                            setSaved((s) => s.filter((x) => x.id !== t.id));
                            setMessage("Removed from this device.");
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <div className="cloud-section">
              <h3>
                <Cloud size={20} /> Take your plans between devices
              </h3>
              <p>
                Cloud upload is opt-in. Your trip notes and checklist are
                included when you upload a trip.
              </p>
              <div className="actions">
                <button
                  className="secondary"
                  disabled={!!busy}
                  onClick={() =>
                    run("Uploading current trip", async () => {
                      if (!user || user.expired)
                        throw Error(
                          "Sign in with a configured PixelID account first.",
                        );
                      await saveCloud(trip, user.access_token);
                      setMessage(
                        "Current trip uploaded to your private cloud storage.",
                      );
                    })
                  }
                >
                  Upload current trip
                </button>
                <button
                  className="secondary"
                  disabled={!!busy}
                  onClick={() =>
                    run("Loading cloud trips", async () => {
                      if (!user || user.expired)
                        throw Error(
                          "Sign in with a configured PixelID account first.",
                        );
                      const data = await api(
                        "/trips",
                        undefined,
                        user.access_token,
                      );
                      const incoming = data.trips.filter(validateTrip);
                      setSaved((s) => [
                        ...incoming,
                        ...s.filter(
                          (t) => !incoming.some((x: Trip) => x.id === t.id),
                        ),
                      ]);
                      setMessage("Cloud trips loaded.");
                    })
                  }
                >
                  Load cloud trips
                </button>
              </div>
            </div>
          </section>
        )}
        {page === "explore" && (
          <section className="section explore-page">
            <div className="eyebrow purple">FOLLOW YOUR CURIOSITY</div>
            <h1>Anywhere sounds good.</h1>
            <p>
              A curated starting point for your next trip. No affordability or
              availability claims — compare actual offers before choosing.
            </p>
            <div className="destination-grid">
              {destinations.map((d) => (
                <article className="destination" key={d.name}>
                  <button
                    className="destination-image"
                    aria-label={`Explore ${d.name}`}
                    style={{ backgroundImage: `url(${photo(d.image)})` }}
                    onClick={() => {
                      update({
                        destination: d.name,
                        name: `Exploring ${d.name}`,
                        places: [
                          { id: d.name, name: d.name, lat: d.lat, lon: d.lon },
                        ],
                        route: null,
                      });
                      go("planner");
                    }}
                  />
                  <h3>{d.name}</h3>
                  <p>
                    {d.country} · {d.tag}
                  </p>
                  <button
                    className="text-button"
                    onClick={() => {
                      update({ destination: d.name });
                      go("search");
                    }}
                  >
                    Compare travel options <ArrowUpRight size={14} />
                  </button>
                </article>
              ))}
            </div>
            <Suspense fallback={<div className="skeleton map" />}>
              <TripMap
                places={destinations.map((d) => ({
                  id: d.name,
                  name: d.name,
                  lat: d.lat,
                  lon: d.lon,
                }))}
                route={null}
              />
            </Suspense>
          </section>
        )}
      </main>
      <footer>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go("discover");
          }}
        >
          <Navigation size={20} /> pixel<span>trip</span>
        </a>
        <p>Anywhere. Any budget. One plan.</p>
        <div>
          <a href="https://hellven73.github.io/pixelos/">
            PixelOS <ArrowUpRight size={12} />
          </a>
          <a href="https://pixelarcade.com.au/">
            PixelArcade <ArrowUpRight size={12} />
          </a>
          <button onClick={() => setModal("services")}>
            Services & privacy
          </button>
        </div>
        <small>
          Made for the journey. © {new Date().getFullYear()} PixelTrip
        </small>
      </footer>
      <button
        className="assistant-fab"
        aria-label="Open trip assistant"
        onClick={() => setAssistant(!assistant)}
      >
        <Sparkles size={20} />
        <span>Plan with me</span>
      </button>
      {assistant && (
        <aside className="assistant-box">
          <div className="panel-heading">
            <h3>
              <Sparkles size={17} /> A little help with the plan
            </h3>
            <button
              className="icon"
              aria-label="Close assistant"
              onClick={() => setAssistant(false)}
            >
              <X size={18} />
            </button>
          </div>
          <p>
            Tell me what to change. I’ll keep locked activities and use your
            destination, dates and budget.
          </p>
          {conversation.slice(-3).map((c, i) => (
            <div className="chat-message" key={i}>
              {c}
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const text = String(f.get("refine"));
              setPrompt(text);
              generate(text);
            }}
          >
            <textarea
              name="refine"
              aria-label="Message trip assistant"
              maxLength={2000}
              placeholder="More gardens and a slower pace…"
              required
            />
            <button className="primary" disabled={!!busy}>
              Refine itinerary <ArrowRight size={16} />
            </button>
          </form>
        </aside>
      )}
      {busy && (
        <div className="busy" role="status">
          <span className="spinner" />
          {busy}…
        </div>
      )}
      {message && (
        <div className="toast" role="status">
          <Check size={17} />
          {message}
        </div>
      )}
      {modal && (
        <div className="modal-backdrop" onClick={() => setModal("")}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "palette"
                ? "Command palette"
                : modal === "export"
                  ? "Export trip"
                  : "PixelTrip details"
            }
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="icon modal-close"
              aria-label="Close dialog"
              onClick={() => setModal("")}
            >
              <X size={20} />
            </button>
            {modal === "palette" && (
              <>
                <h2>Where to?</h2>
                <input
                  autoFocus
                  aria-label="Search commands"
                  placeholder="Search pages and actions…"
                  value={palette}
                  onChange={(e) => setPalette(e.target.value)}
                />
                {[
                  ...nav.map(([id, label]) => ({
                    label,
                    action: () => go(id),
                  })),
                  { label: "Explore anywhere", action: () => go("explore") },
                  { label: "Save current trip", action: save },
                  { label: "Toggle theme", action: () => setDark(!dark) },
                  {
                    label: "Export trip",
                    action: () => setTimeout(() => setModal("export"), 0),
                  },
                ]
                  .filter((c) =>
                    c.label.toLowerCase().includes(palette.toLowerCase()),
                  )
                  .map((c) => (
                    <button
                      className="command-item"
                      key={c.label}
                      onClick={() => {
                        setModal("");
                        c.action();
                      }}
                    >
                      {c.label}
                      <ArrowRight size={16} />
                    </button>
                  ))}
              </>
            )}
            {modal === "export" && (
              <>
                <div className="eyebrow purple">TAKE IT WITH YOU</div>
                <h2>Your plan, your way.</h2>
                <p>
                  Shared links contain the trip name and checkpoints only.
                  Anyone with the link can read those details.
                </p>
                <div className="export-grid">
                  {["gpx", "kml", "geojson"].map((f) => (
                    <button
                      className="secondary"
                      key={f}
                      onClick={() =>
                        run("Preparing export", async () =>
                          download(
                            `pixeltrip-route.${f}`,
                            routeExport(trip, f),
                            f === "geojson"
                              ? "application/geo+json"
                              : "application/xml",
                          ),
                        )
                      }
                    >
                      <Download size={16} />
                      {f.toUpperCase()} route
                    </button>
                  ))}
                  <button
                    className="secondary"
                    onClick={() =>
                      run("Preparing calendar", async () =>
                        download(
                          "pixeltrip-calendar.ics",
                          calendarExport(trip),
                          "text/calendar",
                        ),
                      )
                    }
                  >
                    <CalendarDays size={16} />
                    Calendar (.ics)
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      download(
                        "pixeltrip-backup.json",
                        JSON.stringify(trip, null, 2),
                        "application/json",
                      )
                    }
                  >
                    <Download size={16} />
                    Full trip JSON
                  </button>
                  <button
                    className="secondary"
                    onClick={() => {
                      setModal("");
                      setPage("planner");
                      setTab("plan");
                      setTimeout(() => window.print(), 200);
                    }}
                  >
                    Print / save PDF
                  </button>
                  <button
                    className="secondary"
                    onClick={() =>
                      run("Copying share link", async () => {
                        await navigator.clipboard.writeText(
                          shareURL(trip, location.href),
                        );
                        setMessage(
                          "Checkpoint link copied. Notes, expenses and bookings are not shared.",
                        );
                      })
                    }
                  >
                    Copy route link
                  </button>
                  <a
                    className="secondary"
                    target="_blank"
                    rel="noreferrer"
                    href={mapsURL(
                      trip.places,
                      mode === "cycling" ? "bicycling" : mode,
                    )}
                  >
                    Google Maps <ExternalLink size={14} />
                  </a>
                </div>
                <p className="fine">
                  GPX, KML and GeoJSON require a calculated path. PDF uses your
                  browser’s print dialog. Google Maps may recalculate and limit
                  waypoints on mobile. Calendar entries are all-day suggestions.
                </p>
              </>
            )}
            {modal === "offer" && (
              <>
                <h2>Bring an offer with you.</h2>
                <p>
                  This is a manual comparison entry, not a verified live quote.
                </p>
                <form
                  className="offer-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!safeURL(offer.url)) {
                      setError("Use a valid HTTPS booking link.");
                      return;
                    }
                    setOffers((o) => [
                      {
                        ...offer,
                        id: uuid(),
                        amount: +offer.amount,
                        addedAt: new Date().toISOString(),
                      },
                      ...o,
                    ]);
                    setModal("");
                    setMessage("Unverified offer added to your shortlist.");
                  }}
                >
                  {[
                    ["provider", "Provider"],
                    ["url", "Booking link"],
                    ["amount", "Total amount"],
                    ["currency", "Currency"],
                    ["fees", "Known fees / taxes"],
                    ["conditions", "Booking conditions"],
                  ].map(([key, label]) => (
                    <label key={key}>
                      {label}
                      {key === "currency" ? (
                        <select
                          value={offer.currency}
                          onChange={(e) =>
                            setOffer({ ...offer, currency: e.target.value })
                          }
                        >
                          {[
                            "AUD",
                            "USD",
                            "EUR",
                            "GBP",
                            "JPY",
                            "NZD",
                            "CAD",
                            "SGD",
                            "IDR",
                          ].map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          value={(offer as any)[key]}
                          onChange={(e) =>
                            setOffer({ ...offer, [key]: e.target.value })
                          }
                          type={
                            key === "url"
                              ? "url"
                              : key === "amount"
                                ? "number"
                                : "text"
                          }
                          min={key === "amount" ? "0" : undefined}
                          step={key === "amount" ? "0.01" : undefined}
                          required={["provider", "url", "amount"].includes(key)}
                          maxLength={500}
                        />
                      )}
                    </label>
                  ))}
                  <button className="primary">
                    Add to comparison <Plus size={16} />
                  </button>
                </form>
              </>
            )}
            {modal === "services" && (
              <>
                <h2>Connected with care.</h2>
                <p>
                  Manual planning, budgets, exports and local saves work without
                  an account. Guest data stays in this browser until you export
                  or explicitly upload it.
                </p>
                <table>
                  <tbody>
                    {[
                      [
                        "Planning backend",
                        configured
                          ? "Configured"
                          : "Public-service mode (no private keys)",
                      ],
                      [
                        "AI itineraries",
                        caps?.ai
                          ? "Provider configured; subject to quota"
                          : "Map-based planning active; AI awaits backend setup",
                      ],
                      [
                        "Pedestrian / cycling routes",
                        caps?.routing
                          ? configured
                            ? "Backend configured; subject to quota"
                            : "FOSSGIS public routing available"
                          : "Public FOSSGIS routing available; HeiGIT optional",
                      ],
                      [
                        "PixelID",
                        authConfigured
                          ? "Client configured; live sign-in needs verification"
                          : "Shared PixelID email/password account available",
                      ],
                      [
                        "Cloud saves",
                        caps?.cloud
                          ? "Backend configured"
                          : "Shared PixelID private trip storage active",
                      ],
                      [
                        "Travel pricing",
                        "External searches and manual imports",
                      ],
                      ["Weather", "Open-Meteo; noncommercial free tier"],
                    ].map(([k, v]) => (
                      <tr key={k}>
                        <td>{k}</td>
                        <td>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="fine">
                  Map tiles: OpenStreetMap contributors. Public place search:
                  Photon/Overpass. Routing: FOSSGIS/OSRM. Weather: Open-Meteo.
                  Explicit searches send selected locations to these services;
                  public services have no uptime guarantee. AI prompts and
                  destination details are sent to the configured AI provider
                  when you generate. Do not include private booking references
                  in AI prompts. Gemini’s free tier may use inputs to improve
                  products.
                </p>
                <a
                  className="text-button"
                  href="https://github.com/hellven73/pixeltrip#deployment"
                >
                  Setup, provider access & limitations{" "}
                  <ArrowUpRight size={15} />
                </a>
              </>
            )}
            {modal === "login" && (
              <>
                <div className="eyebrow purple">YOUR PIXEL ACCOUNT</div>
                <h2>Sign in to save across devices.</h2>
                <p>
                  Use an existing PixelID email and password. Your password goes
                  directly to the shared PixelID Supabase service.
                </p>
                <form
                  className="plan-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    run("Signing in to PixelID", async () => {
                      const u = await passwordSignIn(
                        String(f.get("email")),
                        String(f.get("password")),
                      );
                      setUser(u);
                      setModal("");
                      setMessage(
                        "Signed in. Upload a trip explicitly to sync it.",
                      );
                    });
                  }}
                >
                  <label>
                    Email
                    <input
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                    />
                  </label>
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <button className="primary" disabled={!!busy}>
                    Sign in to PixelID
                  </button>
                </form>
                <p className="fine">
                  Social sign-in and account creation are managed in the{" "}
                  <a
                    href="https://hellven73.github.io/pixelid/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    PixelID account portal
                  </a>
                  . OAuth client integration remains available when configured.
                </p>
              </>
            )}
            {modal === "account" && (
              <>
                <h2>Your PixelID</h2>
                <p>
                  {user?.profile.name || user?.profile.email || "Signed in"}
                </p>
                <button
                  className="secondary"
                  onClick={() =>
                    run("Signing out", async () => {
                      if (authConfigured) await signOut();
                      else await sharedSignOut();
                      setUser(null);
                      setModal("");
                      setMessage("Signed out of PixelTrip.");
                    })
                  }
                >
                  Sign out of PixelTrip
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
