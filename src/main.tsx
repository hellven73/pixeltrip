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
                        value={expense.catego…17911 tokens truncated…ght: 5px;
  width: 5px;
  border-radius: 50%;
  background: #80a464;
  margin-right: 6px;
}
.weather {
  padding: 22px;
  margin-top: 20px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.weather-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.weather h3 {
  font-size: 13px;
  display: flex;
  gap: 8px;
  align-items: center;
}
.weather p {
  font-size: 11px;
  margin-top: 14px;
}
.weather-now {
  display: flex;
  align-items: center;
  gap: 17px;
  margin-top: 20px;
}
.weather-now > strong {
  font-size: 40px;
  font-weight: 500;
}
.weather-now > span {
  font-size: 12px;
}
.weather-now small {
  display: block;
  margin-top: 5px;
  font-size: 9px;
}
.weather-days {
  display: flex;
  justify-content: space-between;
  margin-top: 18px;
}
.weather-days > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.weather-days strong {
  font-size: 12px;
}
.weather-days small {
  font-size: 9px;
}
.weather-days svg {
  color: #bba461;
}
.service-note {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 17px 7px;
  color: var(--muted);
  font-size: 10px;
  line-height: 1.6;
}
.service-note button {
  display: flex;
  margin-top: 4px;
  font-size: 10px;
}
.panel-heading {
  margin-bottom: 20px;
}
.panel-heading h3 {
  font-size: 17px;
}
.panel-heading p {
  font-size: 12px;
  margin-top: 8px;
}
.inline-form {
  display: flex;
  gap: 8px;
  margin: 15px 0;
}
.inline-form input {
  flex: 1;
  width: 100%;
}
.place-results {
  border: 1px solid var(--line);
  border-radius: 9px;
  max-height: 260px;
  overflow: auto;
  margin-bottom: 18px;
}
.place-results button {
  display: flex;
  align-items: center;
  gap: 10px;
  text-align: left;
  padding: 12px;
  width: 100%;
  border-bottom: 1px solid var(--line);
  font-size: 12px;
}
.place-results button:hover {
  background: var(--soft);
}
.place-results button > span {
  flex: 1;
}
.place-results small,
.stop small {
  display: block;
  font-size: 9px;
  margin-top: 4px;
}
.route-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 13px;
  margin: 18px 0;
}
.checkbox {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 9px;
  font-size: 12px;
  padding: 8px 0;
}
.checkbox input {
  width: 15px;
  height: 15px;
}
.stop-list {
  margin: 20px 0;
}
.stop {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 15px 0;
  border-bottom: 1px solid var(--line);
}
.stop-index {
  background: var(--soft);
  color: var(--purple);
  font-size: 11px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
}
.stop-name {
  font-size: 12px;
  flex: 1;
}
.stop-actions {
  display: flex;
  gap: 0;
}
.stop-actions .icon {
  min-width: 24px;
}
.hint {
  background: var(--soft);
  padding: 18px;
  border-radius: 10px;
  margin-top: 23px;
}
.hint p {
  font-size: 12px;
}
.hint strong {
  font-size: 13px;
}
.hint button {
  margin-top: 6px;
}
.route-summary {
  display: flex;
  gap: 25px;
  flex-wrap: wrap;
  background: var(--bg);
  padding: 20px;
  margin-top: 20px;
  border-radius: 10px;
}
.route-summary strong {
  display: block;
  font-size: 22px;
}
.route-summary small {
  font-size: 10px;
}
.route-summary p {
  font-size: 9px;
  width: 100%;
}
.warning {
  display: block;
  color: #b57e2e;
}
.fine {
  font-size: 10px !important;
  color: var(--muted);
  line-height: 1.7;
  margin-top: 16px;
}
.fine a {
  color: var(--purple);
}
details {
  margin-top: 20px;
  font-size: 12px;
}
summary {
  cursor: pointer;
  color: var(--purple);
}
.manual-location {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  padding-top: 14px;
}
.manual-location input:first-child {
  grid-column: 1/-1;
}
.budget-total {
  background: var(--soft);
  padding: 24px;
  border-radius: 10px;
  text-align: center;
}
.budget-total > small {
  font-size: 9px;
  letter-spacing: 2px;
}
.budget-total > strong {
  display: block;
  color: var(--purple);
  font-size: 40px;
  margin: 9px 0;
  font-weight: 500;
}
.budget-total p {
  font-size: 12px;
}
.budget-total progress {
  width: 100%;
  height: 6px;
  accent-color: var(--purple);
  margin: 20px 0 10px;
}
.budget-total > span {
  font-size: 10px;
  color: var(--muted);
}
.expense-form {
  display: grid;
  grid-template-columns: 1.4fr 1fr;
  gap: 9px;
  margin: 25px 0;
}
.expense-form input {
  width: 100%;
}
.expense-list > div {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 0;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
}
.expense-list > div > span {
  flex: 1;
}
.expense-list small {
  display: block;
  font-size: 9px;
  margin-top: 4px;
}
.conversion {
  margin-top: 25px;
}
.conversion h3 {
  font-size: 15px;
  margin-bottom: 13px;
}
.conversion select {
  margin-right: 10px;
}
.conversion p {
  font-size: 11px;
  margin-top: 13px;
}
.checklist {
  margin-top: 18px;
}
.checklist .checkbox button {
  margin-left: auto;
}
.journal {
  margin-top: 28px;
}
.journal textarea {
  min-height: 180px;
}
.category-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin: 30px 0;
}
.category-tabs button {
  padding: 11px 15px;
  border: 1px solid var(--line);
  border-radius: 20px;
  font-size: 11px;
  background: var(--surface);
}
.category-tabs .active {
  background: var(--purple);
  color: white;
  border-color: var(--purple);
}
.search-page > p {
  font-size: 13px;
  margin-top: 18px;
}
.search-fields {
  display: grid;
  grid-template-columns: 1.2fr 1.2fr 1fr 1fr 0.7fr;
  gap: 13px;
  padding: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.search-fields input {
  width: 100%;
}
.provider-grid,
.offer-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin-top: 25px;
}
.provider {
  padding: 25px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
}
.provider h3 {
  margin: 16px 0 12px;
}
.provider p {
  font-size: 12px;
  margin: 14px 0 20px;
}
.badge {
  display: inline-block;
  font-size: 9px;
  background: var(--soft);
  color: var(--purple);
  padding: 6px 8px;
  border-radius: 4px;
}
.provider .primary {
  margin-top: 8px;
}
.provider > strong {
  display: block;
  font-size: 25px;
  margin-top: 14px;
}
.provider > small {
  display: block;
  font-size: 9px;
}
.provider .actions {
  margin-top: 12px;
}
.notice {
  background: var(--soft);
  border: 1px solid #7954d61a;
  border-radius: 9px;
  padding: 16px 20px;
  display: flex;
  gap: 15px;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--purple);
  line-height: 1.7;
  margin: 25px auto;
  max-width: 1250px;
}
.notice.error {
  background: #fef1e9;
  color: #a45a38;
  border-color: #e6c0ab;
  margin: 20px 5%;
}
.search-page .section-heading {
  margin-top: 45px;
}
.saved-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 22px;
}
.saved-card {
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
  background: var(--surface);
}
.saved-art {
  background: #e7e1f3;
  padding: 30px;
  display: flex;
  align-items: center;
  gap: 20px;
  color: #7954d6;
  min-height: 140px;
}
.saved-art > span {
  font-family: Manrope, sans-serif;
  font-size: 24px;
  font-weight: 550;
  letter-spacing: -1px;
}
.saved-body {
  padding: 23px;
}
.saved-body > small {
  font-size: 8px;
  letter-spacing: 1px;
}
.saved-body h3 {
  margin: 10px 0;
}
.saved-body p {
  font-size: 12px;
}
.saved-body .actions {
  margin-top: 15px;
  justify-content: space-between;
}
.cloud-section {
  background: var(--surface);
  border: 1px solid var(--line);
  padding: 25px;
  border-radius: 12px;
  margin-top: 40px;
}
.cloud-section h3 {
  display: flex;
  gap: 10px;
  align-items: center;
}
.cloud-section p {
  font-size: 12px;
  margin: 14px 0;
}
.explore-page > p {
  font-size: 13px;
  margin: 18px 0 30px;
  max-width: 700px;
}
.explore-page .map {
  margin-top: 40px;
  border-radius: 12px;
}
.assistant-box {
  position: fixed;
  right: 25px;
  bottom: 85px;
  width: 350px;
  max-width: calc(100vw - 30px);
  background: var(--surface);
  border: 1px solid var(--line);
  box-shadow: 0 10px 60px #0002;
  border-radius: 16px;
  padding: 23px;
  z-index: 40;
  max-height: 75vh;
  overflow: auto;
}
.assistant-box .panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 7px;
}
.assistant-box h3 {
  font-size: 13px;
  display: flex;
  gap: 7px;
  align-items: center;
}
.assistant-box p {
  font-size: 12px;
  margin-bottom: 18px;
}
.assistant-box textarea {
  width: 100%;
  margin-bottom: 10px;
}
.chat-message {
  font-size: 12px;
  padding: 12px;
  border-radius: 8px;
  background: var(--soft);
  margin-bottom: 10px;
}
.busy,
.toast {
  position: fixed;
  left: 50%;
  transform: translateX(-50%);
  bottom: 30px;
  max-width: 85%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 15px 23px;
  z-index: 100;
  background: var(--ink);
  color: var(--surface);
  box-shadow: 0 4px 25px #0002;
  font-size: 12px;
  border-radius: 10px;
}
.busy {
  bottom: auto;
  top: 105px;
}
.spinner {
  border: 2px solid #fff3;
  border-top-color: #c8b4f6;
  border-radius: 50%;
  height: 17px;
  width: 17px;
  animation: spin 0.8s linear infinite;
}
.skeleton {
  background: linear-gradient(90deg, var(--line), var(--bg), var(--line));
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: #18261e80;
  backdrop-filter: blur(5px);
  z-index: 80;
  display: flex;
  justify-content: center;
  align-items: center;
  padding: 25px;
}
.modal {
  width: 620px;
  max-width: 100%;
  max-height: 85vh;
  overflow: auto;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 17px;
  padding: 35px;
  position: relative;
  box-shadow: 0 20px 80px #0002;
}
.modal h2 {
  font-size: 26px;
  margin: 10px 0 15px;
}
.modal p {
  font-size: 12px;
  margin-bottom: 20px;
}
.modal-close {
  position: absolute;
  right: 12px;
  top: 12px;
}
.modal > input {
  width: 100%;
  margin: 6px 0 18px;
}
.command-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 14px 10px;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
  text-align: left;
}
.command-item:hover {
  background: var(--soft);
}
.export-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.offer-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 15px;
}
.offer-form input {
  width: 100%;
}
.offer-form button {
  grid-column: 1/-1;
}
.modal table {
  width: 100%;
  border-collapse: collapse;
  margin: 20px 0;
  font-size: 11px;
  line-height: 1.5;
}
.modal td {
  border-bottom: 1px solid var(--line);
  padding: 12px 0;
  vertical-align: top;
}
.modal td:first-child {
  width: 42%;
  padding-right: 15px;
  color: var(--muted);
}
.modal .eyebrow {
  margin-top: 8px;
}
.leaflet-control-attribution {
  font-size: 9px !important;
}
[data-theme="dark"] {
  --bg: #151c18;
  --surface: #1e2821;
  --ink: #e8ede4;
  --muted: #9ca69e;
  --line: #344038;
  --purple: #b29ae9;
  --soft: #332c45;
  --green: #334432;
}
[data-theme="dark"] .route-feature {
  background: #232d24;
  border-color: var(--line);
}
[data-theme="dark"] .route-art {
  color: #27322e;
}
[data-theme="dark"] .primary {
  background: #8460d3;
  color: white;
}
[data-theme="dark"] .account {
  background: #b29ae9;
  color: #16191a;
}
[data-theme="dark"] .saved-art {
  background: #332c45;
  color: #b29ae9;
}
[data-theme="dark"] .hero .universal {
  --ink: #27322e;
  --surface: #fff;
  background: #fff;
}
[data-theme="dark"] .hero .universal input {
  color: #27322e;
}
[data-theme="dark"] .notice.error {
  background: #39281e;
  color: #edc09d;
  border-color: #71513b;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes shimmer {
  to {
    background-position: -200% 0;
  }
}
@media (min-width: 1500px) {
  .hero-content {
    margin-left: calc((100vw - 1350px) / 2);
    padding-left: 0;
  }
  .hero {
    min-height: 640px;
  }
  .hero h1 {
    font-size: 72px;
  }
}
@media (max-width: 1050px) {
  .header {
    padding: 0 4%;
    gap: 15px;
  }
  .header nav {
    gap: 0;
  }
  .nav {
    padding: 10px;
    font-size: 11px;
  }
  .hero h1 {
    font-size: 53px;
  }
  .hero {
    min-height: 535px;
  }
  .destination-image {
    height: 220px;
  }
  .destination-grid {
    gap: 15px;
  }
  .route-feature {
    margin: 0 5%;
    gap: 35px;
    padding: 28px;
  }
  .trip-fields {
    grid-template-columns: 1fr 1fr;
  }
  .search-fields {
    grid-template-columns: 1fr 1fr;
  }
  .stop-actions {
    flex-wrap: wrap;
    max-width: 50px;
  }
  .workspace-grid {
    gap: 20px;
  }
  .planner-panel {
    padding: 20px;
  }
  .map {
    height: 380px;
  }
  .intro-strip {
    gap: 20px;
  }
  .intro-strip small {
    font-size: 9px;
  }
  .provider-grid,
  .offer-list {
    grid-template-columns: repeat(2, 1fr);
  }
}
@media (max-width: 760px) {
  h1 {
    font-size: 36px;
  }
  h2 {
    font-size: 26px;
  }
  .header {
    height: 72px;
    padding: 0 5%;
    gap: 10px;
  }
  .brand {
    font-size: 23px;
  }
  .brand-mark {
    width: 30px;
    height: 30px;
    border-radius: 9px;
  }
  .beta {
    font-size: 6px;
  }
  .header nav {
    display: none;
    position: absolute;
    top: 72px;
    left: 0;
    right: 0;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    padding: 12px 5%;
    box-shadow: var(--shadow);
  }
  .header nav.open {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .nav svg {
    display: block;
  }
  .nav {
    font-size: 12px;
  }
  .header-actions {
    gap: 3px;
  }
  .account {
    padding: 9px 12px;
    font-size: 10px;
    gap: 6px;
  }
  .desktop {
    display: none;
  }
  .mobile {
    display: inline-flex;
  }
  .hero {
    margin: 12px 12px 0;
    min-height: 575px;
    border-radius: 13px;
    align-items: flex-start;
  }
  .hero-content {
    padding: 54px 25px 65px;
  }
  .hero-shade {
    background:
      linear-gradient(90deg, #102920d4, #10292055),
      linear-gradient(0deg, #10292077, transparent);
  }
  .hero h1 {
    font-size: 44px;
    letter-spacing: -1.8px;
    margin: 22px 0 18px;
  }
  .hero p {
    font-size: 12px;
  }
  .hero .eyebrow {
    font-size: 7px;
    letter-spacing: 1.6px;
  }
  .universal {
    flex-wrap: wrap;
    gap: 10px;
    padding: 14px;
    margin-top: 28px;
  }
  .universal input {
    font-size: 11px;
    min-width: 140px;
    padding: 8px 0;
  }
  .universal > svg {
    width: 18px;
  }
  .universal button {
    width: 100%;
    font-size: 12px;
    padding: 12px;
  }
  .suggestions {
    gap: 6px;
    font-size: 7px;
    margin-top: 14px;
  }
  .suggestions button {
    font-size: 8px;
    padding: 6px 7px;
  }
  .photo-caption {
    font-size: 8px;
    bottom: 19px;
    left: 25px;
  }
  .photo-caption span {
    font-size: 7px;
  }
  .intro-strip {
    grid-template-columns: 1fr;
    padding: 23px 0;
    gap: 19px;
    margin: 0 7%;
  }
  .intro-strip > div {
    gap: 13px;
  }
  .intro-strip strong {
    font-size: 12px;
  }
  .intro-strip small {
    font-size: 10px;
  }
  .tiny-icon {
    width: 34px;
    height: 34px;
  }
  .section {
    padding: 42px 6%;
  }
  .section-heading {
    align-items: flex-start;
    gap: 17px;
    flex-wrap: wrap;
    margin-bottom: 23px;
  }
  .section-heading p {
    font-size: 11px;
  }
  .section-heading > .text-button {
    font-size: 11px;
  }
  .destination-grid {
    grid-template-columns: 1fr 1fr;
    gap: 22px 14px;
  }
  .destination-image {
    height: 210px;
  }
  .image-tag {
    font-size: 6px;
    padding: 5px 6px;
    left: 9px;
    top: 10px;
    letter-spacing: 0.6px;
  }
  .destination-title {
    margin-top: 12px;
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }
  .destination h3 {
    font-size: 16px;
  }
  .destination-title small {
    font-size: 9px;
  }
  .destination p {
    font-size: 10px;
  }
  .image-arrow {
    height: 27px;
    width: 27px;
    bottom: 10px;
    right: 10px;
  }
  .image-arrow svg {
    width: 17px;
  }
  .route-feature {
    grid-template-columns: 1fr;
    gap: 24px;
    margin: 0 5%;
    padding: 20px;
    border-radius: 13px;
  }
  .route-art {
    min-height: 345px;
    padding: 18px;
  }
  .route-feature-copy {
    padding: 5px 5px 12px;
  }
  .route-feature-copy h2 {
    font-size: 30px;
  }
  .route-feature-copy p {
    max-width: none;
  }
  .closing {
    padding: 50px 25px;
  }
  .closing h2 {
    font-size: 23px;
  }
  footer {
    gap: 16px;
    padding: 25px 6% 80px;
  }
  footer > div {
    margin-left: 0;
    width: 100%;
    gap: 18px;
  }
  footer p {
    font-size: 9px;
  }
  .workspace {
    padding: 28px 5% 40px;
  }
  .workspace-heading {
    flex-wrap: wrap;
    gap: 20px;
  }
  .workspace-heading > div:first-child {
    width: 100%;
  }
  .trip-title {
    font-size: 27px;
  }
  .workspace-tabs {
    gap: 8px;
    overflow: auto;
    margin: 18px 0;
  }
  .workspace-tabs button {
    font-size: 10px;
    gap: 6px;
    white-space: nowrap;
    padding: 13px 7px;
  }
  .workspace-tabs svg {
    width: 14px;
  }
  .workspace-grid {
    display: flex;
    flex-direction: column;
  }
  .planner-panel,
  .map-panel {
    width: 100%;
  }
  .planner-panel {
    padding: 19px;
  }
  .map-panel {
    position: static;
  }
  .map {
    height: 335px;
  }
  .trip-fields {
    gap: 12px;
  }
  .trip-fields input {
    font-size: 13px;
    padding: 11px 8px;
  }
  .route-controls {
    gap: 10px;
  }
  .primary,
  .secondary {
    font-size: 11px;
    padding: 12px 14px;
  }
  .stop-actions {
    max-width: none;
  }
  .stop {
    gap: 9px;
  }
  .stop-name {
    font-size: 11px;
  }
  .stop-actions .icon {
    min-width: 22px;
  }
  .stop small {
    font-size: 8px;
  }
  .provider-grid,
  .offer-list {
    grid-template-columns: 1fr;
  }
  .search-fields {
    padding: 18px;
    gap: 13px;
  }
  .search-fields label:last-child {
    grid-column: 1/-1;
  }
  .category-tabs {
    gap: 7px;
    margin: 22px 0;
  }
  .category-tabs button {
    font-size: 10px;
    padding: 9px 12px;
  }
  .saved-grid {
    grid-template-columns: 1fr;
  }
  .saved-art {
    min-height: 120px;
  }
  .modal-backdrop {
    padding: 15px;
  }
  .modal {
    padding: 28px 23px;
    max-height: 90vh;
  }
  .modal h2 {
    font-size: 23px;
  }
  .export-grid {
    gap: 9px;
  }
  .modal .secondary {
    font-size: 10px;
    padding: 12px 9px;
  }
  .offer-form {
    grid-template-columns: 1fr;
  }
  .modal .eyebrow {
    font-size: 8px;
  }
  .busy,
  .toast {
    font-size: 11px;
    max-width: 90%;
    width: max-content;
    bottom: 85px;
    padding: 14px 18px;
  }
  .busy {
    top: 85px;
    bottom: auto;
  }
  .assistant-fab {
    bottom: 18px;
    right: 18px;
    padding: 13px 16px;
    font-size: 10px;
  }
  .assistant-box {
    right: 15px;
    bottom: 75px;
  }
  .notice.error {
    font-size: 11px;
  }
  .explore-page > p {
    font-size: 12px;
  }
}
@media (max-width: 390px) {
  .hero h1 {
    font-size: 39px;
  }
  .hero-content {
    padding-left: 20px;
    padding-right: 20px;
  }
  .destination-image {
    height: 180px;
  }
  .hero {
    min-height: 580px;
  }
  .header .beta {
    display: none;
  }
  .account > svg {
    display: none;
  }
  .brand {
    font-size: 21px;
  }
  .header-actions {
    gap: 0;
  }
  .stop-actions {
    flex-wrap: wrap;
    max-width: 48px;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *:before,
  *:after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
@media print {
  .header,
  footer,
  .assistant-fab,
  .assistant-box,
  .workspace-tabs,
  .workspace-heading .actions,
  .plan-form,
  .trip-fields,
  .map-panel,
  .busy,
  .toast,
  .modal-backdrop,
  .notice,
  .activity .actions {
    display: none !important;
  }
  body,
  :root {
    background: white !important;
    color: black !important;
  }
  .workspace,
  .section {
    padding: 0;
    max-width: none;
  }
  .workspace-grid {
    display: block;
  }
  .planner-panel {
    border: 0;
    padding: 0;
  }
  .trip-title {
    color: black;
  }
  .activity {
    break-inside: avoid;
  }
  .activity-body {
    border-color: #ddd;
  }
  .day {
    break-inside: auto;
  }
  .activity a {
    color: #555;
  }
  .workspace-heading p {
    margin-bottom: 20px;
  }
}

.fare-panel{margin:2rem 0;padding:1.5rem;border:1px solid var(--border);border-radius:24px}.fare-panel .search-fields{align-items:end}.fare-panel .muted{font-size:.85rem;opacity:.75}.fare-panel .provider-grid{margin-top:1rem}
