import React, { useState } from "react";
import { api } from "./api";
export default function FlightFares() {
  const [origin, setOrigin] = useState("SYD"),
    [destination, setDestination] = useState("MEL"),
    [month, setMonth] = useState(
      new Date()
        .toLocaleDateString("en-CA", { timeZone: "Australia/Sydney" })
        .slice(0, 7),
    ),
    [currency, setCurrency] = useState("AUD"),
    [oneWay, setOneWay] = useState(false),
    [busy, setBusy] = useState(false),
    [result, setResult] = useState<any>(null),
    [error, setError] = useState("");
  return (
    <section className="fare-panel" aria-label="Flight fare finder">
      <div className="eyebrow purple">RECENTLY FOUND FLIGHT PRICES</div>
      <h2>A cheaper month to fly?</h2>
      <p>
        Explore cached economy fares for one adult. These are recent finds, not
        live quotes or a group total. Each result shows its own dates.
      </p>
      <form
        className="search-fields"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setResult(null);
          setError("");
          try {
            setResult(
              await api("/flights", {
                origin,
                destination,
                month,
                currency,
                oneWay,
              }),
            );
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Fare search unavailable.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          From airport / city code
          <input
            aria-label="Fare origin code"
            required
            pattern="[A-Z]{3}"
            maxLength={3}
            value={origin}
            onChange={(e) => {
              setOrigin(e.target.value.toUpperCase());
              setResult(null);
            }}
          />
        </label>
        <label>
          To airport / city code
          <input
            aria-label="Fare destination code"
            required
            pattern="[A-Z]{3}"
            maxLength={3}
            value={destination}
            onChange={(e) => {
              setDestination(e.target.value.toUpperCase());
              setResult(null);
            }}
          />
        </label>
        <label>
          Departure month
          <input
            aria-label="Fare departure month"
            required
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setResult(null);
            }}
          />
        </label>
        <label>
          Fare currency
          <select
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setResult(null);
            }}
          >
            {["AUD", "USD", "EUR", "GBP", "NZD", "JPY", "CAD", "SGD"].map(
              (c) => (
                <option key={c}>{c}</option>
              ),
            )}
          </select>
        </label>
        <label>
          Journey
          <select
            value={oneWay ? "one" : "return"}
            onChange={(e) => {
              setOneWay(e.target.value === "one");
              setResult(null);
            }}
          >
            <option value="return">Return</option>
            <option value="one">One way</option>
          </select>
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Checking fares…" : "Find recent fares"}
        </button>
      </form>
      <p className="muted">
        Use three-letter codes: Sydney SYD · Melbourne MEL · Brisbane BNE ·
        London LON · Tokyo TYO. This finder searches a whole month; your
        itinerary stays unchanged.
      </p>
      <div role="status" aria-live="polite">
        {error && <p className="notice">{error}</p>}
        {result && (
          <>
            <p>{result.notice}</p>
            <p className="muted">
              Source: {result.provider} · Retrieved{" "}
              {new Date(result.retrievedAt).toLocaleString()}
            </p>
            {!result.fares.length && (
              <p>
                No recent fares matched. That does not mean flights are sold
                out. Try another month or search the providers below.
              </p>
            )}
            <div className="provider-grid">
              {result.fares.map((f: any, i: number) => (
                <article className="provider" key={i}>
                  <span className="badge">Cached fare · 1 adult · Economy</span>
                  <h3>
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: f.currency,
                    }).format(f.amount)}
                  </h3>
                  <p>
                    {f.origin} → {f.destination}
                    <br />
                    Departs {f.departure}
                    {f.returnDate && (
                      <>
                        <br />
                        Returns {f.returnDate}
                      </>
                    )}
                    <br />
                    {f.stops === null
                      ? "Stops not supplied"
                      : f.stops === 0
                        ? "Nonstop"
                        : `${f.stops} stop(s)`}
                  </p>
                  <p>Found {new Date(f.foundAt).toLocaleString()}</p>
                  <a
                    className="secondary"
                    href={f.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Recheck on Aviasales ↗
                  </a>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
