import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Place, Route } from "./types";
export default function TripMap({
  places,
  route,
}: {
  places: Place[];
  route: Route | null;
}) {
  const element = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null),
    group = useRef<L.LayerGroup | null>(null);
  useEffect(() => {
    if (!element.current) return;
    const m = L.map(element.current, { scrollWheelZoom: false }).setView(
      [-33.856, 151.205],
      13,
    );
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Routes: <a href="https://routing.openstreetmap.de/about.html">FOSSGIS/OSRM</a> · <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a>',
      maxZoom: 19,
    }).addTo(m);
    map.current = m;
    group.current = L.layerGroup().addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(element.current);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current,
      g = group.current;
    if (!m || !g) return;
    g.clearLayers();
    const bounds: L.LatLngExpression[] = [];
    places.forEach((p, i) => {
      const marker = L.marker([p.lat, p.lon], {
        icon: L.divIcon({
          className: "checkpoint",
          html: `<span>${i + 1}</span>`,
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        }),
      });
      const popup = document.createElement("div");
      popup.textContent = p.name;
      marker.bindPopup(popup).addTo(g);
      bounds.push([p.lat, p.lon]);
    });
    if (route) {
      const line = route.coordinates.map(
        ([lon, lat]) => [lat, lon] as L.LatLngTuple,
      );
      L.polyline(line, { color: "#7954d6", weight: 5, opacity: 0.85 }).addTo(g);
      bounds.push(...line);
    }
    if (bounds.length)
      m.fitBounds(L.latLngBounds(bounds), { padding: [45, 45], maxZoom: 15 });
  }, [places, route]);
  return (
    <div
      className="map"
      ref={element}
      aria-label="Interactive trip map"
      role="region"
    />
  );
}
