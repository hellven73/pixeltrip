const memory = new Map();
const queues = new Map();
const ttl = {
  geo: 86400000,
  route: 1800000,
  weather: 900000,
  poi: 3600000,
  fx: 3600000,
};
function readCache(key) {
  try {
    const value =
      memory.get(key) ||
      JSON.parse(sessionStorage.getItem("pixeltrip-public:" + key) || "null");
    return value && value.expires > Date.now() ? value.data : null;
  } catch {
    return memory.get(key)?.expires > Date.now() ? memory.get(key).data : null;
  }
}
function writeCache(key, data, age) {
  const item = { data, expires: Date.now() + age };
  memory.set(key, item);
  if (memory.size > 80) memory.delete(memory.keys().next().value);
  try {
    sessionStorage.setItem("pixeltrip-public:" + key, JSON.stringify(item));
  } catch {}
  return data;
}
async function remote(url, { key = url, age = 60000, options = {} } = {}) {
  const cached = readCache(key);
  if (cached) return cached;
  const host = new URL(url).host;
  const earlier = queues.get(host) || Promise.resolve();
  let release;
  const done = new Promise((r) => (release = r));
  queues.set(host, done);
  await earlier.catch(() => {});
  const fresh = readCache(key);
  if (fresh) {
    release();
    return fresh;
  }
  try {
    const result = await fetch(url, {
      ...options,
      signal: AbortSignal.timeout(host.includes("overpass") ? 14000 : 30000),
    });
    if (!result.ok)
      throw Error(
        result.status === 429
          ? "The public provider is busy. Wait a moment before trying again."
          : "The public provider is unavailable. Try again later.",
      );
    const data = await result.json();
    return writeCache(key, data, age);
  } finally {
    setTimeout(release, 1100);
  }
}
export const coordinate = (p) =>
  p &&
  Number.isFinite(p.lat) &&
  Math.abs(p.lat) <= 90 &&
  Number.isFinite(p.lon) &&
  Math.abs(p.lon) <= 180;
export async function publicPlaces(query) {
  const q = String(query || "")
    .trim()
    .slice(0, 150);
  if (q.length < 2) throw Error("Enter a place or address.");
  const response = await remote(
    "https://photon.komoot.io/api/?" +
      new URLSearchParams({ q, limit: "6", lang: "en" }),
    { key: "geo-" + q.toLowerCase(), age: ttl.geo },
  );
  return {
    places: (response.features || [])
      .map((f) => ({
        id: `${f.properties.osm_type}/${f.properties.osm_id}`,
        name: [
          f.properties.name,
          f.properties.street,
          f.properties.city,
          f.properties.country,
        ]
          .filter((x, i, a) => x && a.indexOf(x) === i)
          .join(", "),
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
        category: f.properties.osm_value,
        source: "OpenStreetMap / Photon",
      }))
      .filter(coordinate),
  };
}
export async function publicWeather(p) {
  if (!coordinate(p)) throw Error("Choose a valid location for the forecast.");
  return remote(
    "https://api.open-meteo.com/v1/forecast?" +
      new URLSearchParams({
        latitude: String(p.lat),
        longitude: String(p.lon),
        current: "temperature_2m,weather_code",
        daily:
          "temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max",
        hourly: "temperature_2m,precipitation_probability",
        timezone: "auto",
        forecast_days: "7",
      }),
    {
      key: `weather-${p.lat.toFixed(3)}-${p.lon.toFixed(3)}`,
      age: ttl.weather,
    },
  );
}
export async function publicRoute(body) {
  if (
    !Array.isArray(body.places) ||
    body.places.length < 2 ||
    body.places.length > 25 ||
    !body.places.every(coordinate)
  )
    throw Error("Add 2–25 valid checkpoints.");
  const graph = {
    walking: "foot",
    running: "foot",
    cycling: "bike",
    driving: "car",
  }[body.mode];
  if (!graph) throw Error("Choose walking, running, cycling or driving.");
  const points = body.places.map((p) => [p.lon, p.lat]);
  if (body.circular) points.push(points[0]);
  const response = await remote(
    `https://routing.openstreetmap.de/routed-${graph}/route/v1/driving/${points.map((p) => p.join(",")).join(";")}?overview=full&geometries=geojson&steps=false&generate_hints=false`,
    { key: `route-${graph}-${JSON.stringify(points)}`, age: ttl.route },
  );
  const route = response.routes?.[0];
  if (
    response.code !== "Ok" ||
    !route?.geometry?.coordinates?.length ||
    !Number.isFinite(route.distance) ||
    !Number.isFinite(route.duration)
  )
    throw Error(
      "No navigable route was found. Move a checkpoint closer to a mapped path or road.",
    );
  if (response.waypoints?.some((w) => w.distance > 500))
    throw Error(
      "A checkpoint is more than 500 m from a routable path. Move it closer before calculating.",
    );
  return {
    coordinates: route.geometry.coordinates,
    distance: route.distance,
    duration: route.duration,
    mode: body.mode,
    provider: `FOSSGIS / OSRM ${graph} profile · OpenStreetMap`,
    checkedAt: new Date().toISOString(),
  };
}
async function nearby(p) {
  const data = `[out:json][timeout:8];(nwr(around:6000,${p.lat},${p.lon})[tourism~"^(attraction|museum|gallery|viewpoint)$"][name];nwr(around:4000,${p.lat},${p.lon})[leisure=park][name];nwr(around:2000,${p.lat},${p.lon})[amenity~"^(restaurant|cafe)$"][name];);out center 100;`;
  const r = await remote("https://overpass-api.de/api/interpreter", {
    key: `poi-${p.lat.toFixed(3)}-${p.lon.toFixed(3)}`,
    age: ttl.poi,
    options: {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data }),
    },
  });
  return (r.elements || [])
    .map((p) => ({
      id: `${p.type}/${p.id}`,
      name: p.tags?.["name:en"] || p.tags?.name,
      lat: p.lat ?? p.center?.lat,
      lon: p.lon ?? p.center?.lon,
      category: p.tags?.tourism || p.tags?.leisure || p.tags?.amenity,
      openingHours: p.tags?.opening_hours,
      source: "OpenStreetMap via Overpass",
    }))
    .filter((p) => p.name && coordinate(p));
}
const dist = (a, b) =>
  (a.lat - b.lat) ** 2 +
  ((a.lon - b.lon) * Math.cos((a.lat * Math.PI) / 180)) ** 2;
export function assemblePlan(body, candidates, center) {
  const days = Math.max(1, Math.min(14, Number(body.days) || 1)),
    wanted = String(body.prompt || "").toLowerCase();
  const selected = [],
    used = new Set();
  const locks = Array.isArray(body.locked) ? body.locked : [];
  for (const lock of locks) {
    const place = candidates.find((p) => p.id === lock.id);
    if (!place)
      throw Error(
        "A locked place is missing from the current map results. Keep your plan or unlock it before regenerating.",
      );
    if (
      !["Morning", "Afternoon", "Evening"].includes(lock.period) ||
      !Number.isInteger(lock.day) ||
      lock.day < 1 ||
      lock.day > days
    )
      throw Error("A locked activity has an invalid day or period.");
    selected.push({
      id: crypto.randomUUID(),
      place,
      day: lock.day,
      period: lock.period,
      locked: true,
      note: "Locked visit retained. Confirm opening hours, accessibility and any entry fees.",
    });
    used.add(place.id);
  }
  let last = center;
  const rank = (p) => {
    let value = 0;
    if (
      /scenic|water|walk|nature|park|garden/.test(wanted) &&
      ["park", "viewpoint"].includes(p.category)
    )
      value -= 0.00015;
    if (
      /museum|art|culture/.test(wanted) &&
      ["museum", "gallery"].includes(p.category)
    )
      value -= 0.00015;
    return value + dist(last, p);
  };
  for (let day = 1; day <= days; day++)
    for (const period of ["Morning", "Afternoon", "Evening"]) {
      if (selected.some((a) => a.day === day && a.period === period)) continue;
      let pool = candidates.filter((p) => !used.has(p.id));
      const food = pool.filter((p) =>
        ["restaurant", "cafe"].includes(p.category),
      );
      if (
        period === "Afternoon" &&
        /food|cafe|restaurant|eat/.test(wanted) &&
        food.length
      )
        pool = food;
      else {
        const sights = pool.filter(
          (p) => !["restaurant", "cafe"].includes(p.category),
        );
        if (sights.length) pool = sights;
      }
      const place = pool.sort((a, b) => rank(a) - rank(b))[0];
      if (!place) continue;
      used.add(place.id);
      last = place;
      selected.push({
        id: crypto.randomUUID(),
        place,
        day,
        period,
        locked: false,
        note: "Map-based suggestion, arranged by proximity. Allow travel time and breaks; confirm opening hours, suitability, entry fees and availability with the venue.",
      });
    }
  const activities = selected.sort(
    (a, b) =>
      a.day - b.day ||
      ["Morning", "Afternoon", "Evening"].indexOf(a.period) -
        ["Morning", "Afternoon", "Evening"].indexOf(b.period),
  );
  if (!activities.length)
    throw Error("No mapped places were available. Add your own checkpoints.");
  return {
    name: `${body.destination} · ${days}-day plan`,
    activities,
    places: activities.filter((a) => a.day === 1).map((a) => a.place),
    weather: null,
    planningMode: "map-based",
    notice: "Automatic map-based draft. No AI or live booking prices are used.",
  };
}
export async function publicPlan(body) {
  const { places } = await publicPlaces(body.destination);
  if (!places.length)
    throw Error("Destination not found. Use a city and country.");
  const center =
    places.find((p) => ["city", "town", "village"].includes(p.category)) ||
    places[0];
  let candidates = [];
  try {
    candidates = await nearby(center);
  } catch {}
  if (!candidates.length) candidates = curatedPlaces(center);
  const result = assemblePlan(body, candidates, center);
  result.weather = await publicWeather(center).catch(() => null);
  return result;
}
export function localIntent(prompt) {
  const text = String(prompt || "").trim();
  const city =
    (text.match(/\bto\s+(.+)/i)?.[1] || text).match(
      /\b(Sydney|Tokyo|Kyoto|Osaka|Melbourne|Brisbane|Perth|Adelaide|Hobart|Canberra|London|Paris|Rome|Singapore|Bangkok|Auckland|Queenstown|Bali|New York|Seoul|Hong Kong)\b/i,
    )?.[1] || "";
  const days =
    Number(text.match(/\b(\d+)\s*[- ]?day/i)?.[1] || 0) ||
    (/\bweek\b/i.test(text) ? 7 : null);
  const travellers =
    Number(
      text.match(
        /(?:for|with)\s+(\d+)\s*(?:people|travellers|adults|persons)/i,
      )?.[1] || 0,
    ) || null;
  const category = /hotel|apartment|hostel/i.test(text)
    ? /apartment/i.test(text)
      ? "Apartments"
      : /hostel/i.test(text)
        ? "Hostels"
        : "Hotels"
    : /parking/i.test(text)
      ? "Parking"
      : /flight|plane|airfare/i.test(text)
        ? "Flights"
        : /train/i.test(text)
          ? "Trains"
          : null;
  return {
    intent: category
      ? "search"
      : /\b(walk|walking|run|cycling|route|day trip)\b/i.test(text)
        ? "route"
        : "plan",
    destination: city,
    days,
    travellers,
    category,
    from: text.match(/\bfrom\s+([A-Za-z ]+?)\s+to\b/i)?.[1] || "",
    start: text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] || null,
  };
}
export async function publicAPI(path, body = {}) {
  if (path === "/health")
    return {
      ai: false,
      routing: true,
      cloud: true,
      places: true,
      mode: "public-services",
    };
  if (path === "/intent") return localIntent(body.prompt);
  if (path === "/places") return publicPlaces(body.query);
  if (path === "/weather") return publicWeather(body);
  if (path === "/route") return publicRoute(body);
  if (path === "/plan") return publicPlan(body);
  if (path === "/currency") {
    if (
      !/^[A-Z]{3}$/.test(body.from) ||
      !/^[A-Z]{3}$/.test(body.to) ||
      !Number.isFinite(body.amount) ||
      body.amount < 0
    )
      throw Error("Enter valid currencies and amount.");
    if (body.from === body.to)
      return {
        amount: body.amount,
        currency: body.to,
        date: new Date().toISOString().slice(0, 10),
      };
    const data = await remote(
      `https://api.frankfurter.dev/v1/latest?base=${body.from}&symbols=${body.to}`,
      { key: `fx-${body.from}-${body.to}`, age: ttl.fx },
    );
    if (!Number.isFinite(data.rates?.[body.to]))
      throw Error("No reference rate for this currency.");
    return {
      amount: body.amount * data.rates[body.to],
      currency: body.to,
      date: data.date,
    };
  }
  throw Error(
    "Cloud accounts and AI need the secure backend. Local trips and map-based planning work without an account.",
  );
}

export function curatedPlaces(center) {
  if (Math.abs(center.lat + 33.87) < 0.2 && Math.abs(center.lon - 151.21) < 0.2)
    return [
      {
        id: "curated/town-hall",
        name: "Town Hall Station, Sydney",
        lat: -33.8733,
        lon: 151.2067,
        category: "station",
        source: "PixelTrip curated Sydney checkpoint",
      },
      {
        id: "curated/darling-harbour",
        name: "Darling Harbour",
        lat: -33.8721,
        lon: 151.1994,
        category: "viewpoint",
        source: "PixelTrip curated Sydney checkpoint",
      },
      {
        id: "curated/barangaroo",
        name: "Barangaroo Reserve",
        lat: -33.8586,
        lon: 151.2014,
        category: "park",
        source: "PixelTrip curated Sydney checkpoint",
      },
      {
        id: "curated/dawes",
        name: "Dawes Point, Harbour Bridge",
        lat: -33.8523,
        lon: 151.2107,
        category: "viewpoint",
        source: "PixelTrip curated Sydney checkpoint",
      },
    ];
  return [];
}
