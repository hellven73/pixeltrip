export const categories = [
  "Flights",
  "Hotels",
  "Apartments",
  "Hostels",
  "Trains",
  "Metro",
  "Buses",
  "Ferries",
  "Car rentals",
  "Cruises",
  "Parking",
  "Activities",
];
export function safeURL(value) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" ? u.href : null;
  } catch {
    return null;
  }
}
export function bookingLinks({
  from = "",
  destination = "",
  start = "",
  end = "",
  travellers = 1,
  category = "Flights",
}) {
  const q = encodeURIComponent(
    `${category} ${from ? `from ${from} to ` : ""}${destination} ${start} ${end} ${travellers} travellers`,
  );
  if (["Hotels", "Apartments", "Hostels"].includes(category))
    return [
      {
        name: "Booking.com",
        url: `https://www.booking.com/searchresults.html?ss=${encodeURIComponent(destination)}&checkin=${start}&checkout=${end}&group_adults=${travellers}&no_rooms=1`,
      },
      {
        name: "Expedia",
        url: `https://www.expedia.com/Hotel-Search?destination=${encodeURIComponent(destination)}&startDate=${start}&endDate=${end}&adults=${travellers}`,
      },
    ];
  if (category === "Flights")
    return [
      {
        name: "Google Flights",
        url: `https://www.google.com/travel/flights?q=${q}`,
      },
      {
        name: "Skyscanner",
        url: "https://www.skyscanner.com.au/transport/flights/",
      },
    ];
  if (category === "Car rentals")
    return [
      {
        name: "Skyscanner car hire",
        url: "https://www.skyscanner.com.au/carhire",
      },
    ];
  if (["Trains", "Metro", "Buses", "Ferries"].includes(category))
    return [
      {
        name: "Rome2Rio",
        url: `https://www.rome2rio.com/map/${encodeURIComponent(from || "Sydney")}/${encodeURIComponent(destination)}`,
      },
      {
        name: "Google Maps transit",
        url: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(destination)}&travelmode=transit`,
      },
    ];
  return [
    {
      name: category === "Parking" ? "Google Maps parking" : "Google search",
      url:
        category === "Parking"
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("parking near " + destination)}`
          : `https://www.google.com/search?q=${q}`,
    },
  ];
}
export function mapsURL(places, mode = "walking") {
  if (!places.length) return "https://www.google.com/maps";
  const coordinate = (p) => `${p.lat},${p.lon}`;
  const q = new URLSearchParams({
    api: "1",
    origin: coordinate(places[0]),
    destination: coordinate(places.at(-1)),
    travelmode: mode === "running" ? "walking" : mode,
  });
  if (places.length > 2)
    q.set("waypoints", places.slice(1, -1).map(coordinate).join("|"));
  return `https://www.google.com/maps/dir/?${q}`;
}
export function xml(v) {
  return String(v).replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
}
export function routeExport(trip, format) {
  const route = trip.route;
  if (!route?.coordinates?.length)
    throw Error("Calculate a route before exporting GPS geometry.");
  if (format === "gpx")
    return `<?xml version="1.0"?><gpx version="1.1" creator="PixelTrip" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(trip.name)}</name><trkseg>${route.coordinates.map(([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}"/>`).join("")}</trkseg></trk></gpx>`;
  if (format === "kml")
    return `<?xml version="1.0"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(trip.name)}</name><Placemark><LineString><coordinates>${route.coordinates.map((p) => p.slice(0, 2).join(",")).join(" ")}</coordinates></LineString></Placemark>${trip.places.map((p) => `<Placemark><name>${xml(p.name)}</name><Point><coordinates>${p.lon},${p.lat}</coordinates></Point></Placemark>`).join("")}</Document></kml>`;
  return JSON.stringify({
    type: "Feature",
    properties: {
      name: trip.name,
      provider: route.provider,
      checkedAt: route.checkedAt,
    },
    geometry: { type: "LineString", coordinates: route.coordinates },
  });
}
const icalEscape = (s) =>
  String(s)
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
export function calendarExport(trip) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trip.start))
    throw Error("Choose a start date first.");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PixelTrip//Trips//EN",
    ...trip.activities.flatMap((a) => {
      const d = new Date(trip.start + "T00:00:00Z");
      d.setUTCDate(d.getUTCDate() + a.day - 1);
      const date = d.toISOString().slice(0, 10).replaceAll("-", "");
      d.setUTCDate(d.getUTCDate() + 1);
      return [
        "BEGIN:VEVENT",
        `UID:${trip.id}-${a.id}@pixeltrip`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
        `DTSTART;VALUE=DATE:${date}`,
        `DTEND;VALUE=DATE:${d.toISOString().slice(0, 10).replaceAll("-", "")}`,
        `SUMMARY:${icalEscape(a.place.name)}`,
        `DESCRIPTION:${icalEscape(a.period + " — " + a.note)}`,
        `LOCATION:${icalEscape(a.place.name)}`,
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
const isString = (x, max = 10000) => typeof x === "string" && x.length <= max;
const coordinate = (p) =>
  p &&
  isString(p.id, 200) &&
  isString(p.name, 300) &&
  Number.isFinite(p.lat) &&
  Math.abs(p.lat) <= 90 &&
  Number.isFinite(p.lon) &&
  Math.abs(p.lon) <= 180 &&
  (!p.source || isString(p.source, 300)) &&
  (!p.openingHours || isString(p.openingHours, 500));
export function validateTrip(t) {
  return (
    !!t &&
    isString(t.id, 200) &&
    isString(t.name, 199) &&
    isString(t.destination, 200) &&
    /^\d{4}-\d{2}-\d{2}$/.test(t.start) &&
    !Number.isNaN(Date.parse(t.start)) &&
    /^[A-Z]{3}$/.test(t.currency) &&
    isString(t.journal) &&
    isString(t.updatedAt, 100) &&
    Number.isInteger(t.days) &&
    t.days >= 1 &&
    t.days <= 30 &&
    Number.isInteger(t.travellers) &&
    t.travellers >= 1 &&
    t.travellers <= 30 &&
    Number.isFinite(t.budget) &&
    t.budget >= 0 &&
    Array.isArray(t.places) &&
    t.places.length <= 30 &&
    t.places.every(coordinate) &&
    Array.isArray(t.activities) &&
    t.activities.length <= 150 &&
    t.activities.every(
      (a) =>
        a &&
        isString(a.id, 200) &&
        coordinate(a.place) &&
        Number.isInteger(a.day) &&
        a.day >= 1 &&
        a.day <= t.days &&
        ["Morning", "Afternoon", "Evening"].includes(a.period) &&
        isString(a.note, 1000) &&
        typeof a.locked === "boolean",
    ) &&
    Array.isArray(t.expenses) &&
    t.expenses.length <= 500 &&
    t.expenses.every(
      (e) =>
        e &&
        isString(e.id, 200) &&
        isString(e.label, 300) &&
        isString(e.category, 100) &&
        ["manual", "estimate"].includes(e.source) &&
        e.currency === t.currency &&
        Number.isFinite(e.amount) &&
        e.amount >= 0,
    ) &&
    Array.isArray(t.checklist) &&
    t.checklist.length <= 200 &&
    t.checklist.every((x) => isString(x, 500)) &&
    Array.isArray(t.checked) &&
    t.checked.length <= 200 &&
    t.checked.every((x) => isString(x, 500)) &&
    (!t.route ||
      (Number.isFinite(t.route.distance) &&
        t.route.distance >= 0 &&
        Number.isFinite(t.route.duration) &&
        t.route.duration >= 0 &&
        isString(t.route.provider, 200) &&
        isString(t.route.checkedAt, 100) &&
        ["walking", "running", "cycling", "driving"].includes(t.route.mode) &&
        Array.isArray(t.route.coordinates) &&
        t.route.coordinates.length <= 50000 &&
        t.route.coordinates.every(
          (p) =>
            Array.isArray(p) &&
            p.length >= 2 &&
            Number.isFinite(p[0]) &&
            Number.isFinite(p[1]) &&
            Math.abs(p[0]) <= 180 &&
            Math.abs(p[1]) <= 90,
        )))
  );
}
export function totalBudget(expenses) {
  return expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
}
export function shareURL(trip, base) {
  const data = {
    name: trip.name,
    places: trip.places.map(({ id, name, lat, lon }) => ({
      id,
      name,
      lat,
      lon,
    })),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  const encoded = btoa(String.fromCharCode(...bytes));
  if (encoded.length > 6000)
    throw Error("Too many checkpoints to share. Export the trip JSON instead.");
  return base.split("#")[0] + "#route=" + encodeURIComponent(encoded);
}
export function parseShared(hash) {
  try {
    const raw = new URLSearchParams(hash.slice(1)).get("route");
    if (!raw || raw.length > 8000) return null;
    const data = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)),
      ),
    );
    if (
      typeof data.name !== "string" ||
      !Array.isArray(data.places) ||
      data.places.length > 30 ||
      !data.places.every(
        (p) =>
          typeof p.name === "string" &&
          Number.isFinite(p.lat) &&
          Number.isFinite(p.lon) &&
          Math.abs(p.lat) <= 90 &&
          Math.abs(p.lon) <= 180,
      )
    )
      return null;
    return data;
  } catch {
    return null;
  }
}
