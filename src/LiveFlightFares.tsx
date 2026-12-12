import React, { useState } from "react";
import { api } from "./api";
export default function LiveFlightFares() {
  const [q, setQ] = useState({
    origin: "SYD",
    destination: "MEL",
    departure: "",
    returnDate: "",
    currency: "AUD",
    adults: 1,
  });
  const [data, setData] = useState<any>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const change = (key: string, value: any) => {
    setQ({ ...q, [key]: value });
    setData(null);
    setError("");
  };
  async function search(tokens: any = {}) {
    setBusy(true);
    setError("");
    setData(null);
    try {
      setData(await api("/live-flights", { ...q, ...tokens }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Fare search unavailable.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="fare-panel" aria-label="Current flight prices">
      <div className="eyebrow purple">CURRENT FLIGHT QUOTES</div>
      <h2>Check fares for your dates.</h2>
      <p>
        Search exact dates, select your flights, then compare seller prices and
        open their booking page. Leave return date blank for one way. Adults
        only; use the seller for children or infants.
      </p>
      <form
        className="search-fields"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        {(["origin", "destination"] as const).map((k) => (
          <label key={k}>
            {k === "origin" ? "From code" : "To code"}
            <input
              aria-label={`Current fare ${k}`}
              required
              maxLength={3}
              pattern="[A-Z]{3}"
              value={q[k]}
              onChange={(e) => change(k, e.target.value.toUpperCase())}
            />
          </label>
        ))}
        <label>
          Departure
          <input
            aria-label="Current fare departure"
            required
            type="date"
            value={q.departure}
            onChange={(e) => change("departure", e.target.value)}
          />
        </label>
        <label>
          Return (optional)
          <input
            aria-label="Current fare return"
            type="date"
            min={q.departure}
            value={q.returnDate}
            onChange={(e) => change("returnDate", e.target.value)}
          />
        </label>
        <label>
          Adults
          <input
            type="number"
            min={1}
            max={9}
            value={q.adults}
            onChange={(e) => change("adults", +e.target.value)}
          />
        </label>
        <label>
          Currency
          <select
            value={q.currency}
            onChange={(e) => change("currency", e.target.value)}
          >
            {["AUD", "USD", "EUR", "GBP", "NZD", "JPY", "CAD", "SGD"].map(
              (c) => (
                <option key={c}>{c}</option>
              ),
            )}
          </select>
        </label>
        <button className="primary" disabled={busy}>
          {busy ? "Checking current fares…" : "Check current fares"}
        </button>
      </form>
      <div role="status" aria-live="polite">
        {error && <p className="notice">{error}</p>}
        {data && (
          <>
            <p>{data.notice}</p>
            <p>
              Checked {new Date(data.checkedAt).toLocaleString()} ·{" "}
              {data.provider} · {data.adults} adult(s) · Economy
            </p>
            {data.phase !== "booking" && (
              <h3>
                {data.phase === "return"
                  ? "Select your return flight"
                  : "Select your outbound flight"}
              </h3>
            )}
            <div className="provider-grid">
              {data.flights.map((f: any, i: number) => (
                <article className="provider" key={i}>
                  <h3>
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: data.currency,
                    }).format(f.price)}
                  </h3>
                  <p>
                    {q.returnDate
                      ? "Quoted return-trip total"
                      : "One-way total"}{" "}
                    for {data.adults} adult(s)
                  </p>
                  {f.flights.map((s: any, j: number) => (
                    <p key={j}>
                      {s.airline} {s.number}
                      <br />
                      {s.from} {s.departure} → {s.to} {s.arrival}
                    </p>
                  ))}
                  <button
                    className="secondary"
                    disabled={busy || (!f.bookingToken && !f.departureToken)}
                    onClick={() =>
                      search(
                        f.bookingToken
                          ? { bookingToken: f.bookingToken }
                          : { departureToken: f.departureToken },
                      )
                    }
                  >
                    {f.bookingToken
                      ? "Get seller prices & booking links"
                      : f.departureToken
                        ? "Choose outbound & see returns"
                        : "Booking link unavailable"}
                  </button>
                </article>
              ))}
              {data.options.map((o: any, i: number) => (
                <article className="provider" key={i}>
                  <h3>{o.seller}</h3>
                  <strong>
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: o.currency,
                    }).format(o.price)}
                  </strong>
                  <p>
                    {o.separateTickets
                      ? `Separate tickets: ${o.part}. Book each part separately; this price may cover only this part.`
                      : "Quoted itinerary total"}
                  </p>
                  {o.baggage.map((b: string, j: number) => (
                    <p key={j}>{b}</p>
                  ))}
                  {o.fields ? (
                    <form action={o.url} method="post" target="_blank">
                      {o.fields.map(([name, value]: string[], j: number) => (
                        <input
                          key={j}
                          type="hidden"
                          name={name}
                          value={value}
                        />
                      ))}
                      <button className="primary">
                        Book with {o.seller} ↗
                      </button>
                    </form>
                  ) : (
                    <a
                      className="primary"
                      href={o.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Book with {o.seller} ↗
                    </a>
                  )}
                </article>
              ))}
            </div>
            {!data.flights.length && !data.options.length && (
              <p>
                No quotable results or online booking links were returned. Try
                another date or the external providers below.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
