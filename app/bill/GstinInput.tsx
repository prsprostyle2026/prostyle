"use client";

import { useState } from "react";
import { looksLikeGstin, normalizeGstin, placeOfSupplyFor, type GstinDetails } from "./gstin";
import { lookupGstin } from "./gstin-lookup";

type Status = { kind: "idle" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "done"; details: GstinDetails };

// GSTIN box with a "Fetch details" button that fills the rest of the customer form from GST records.
// Typing a complete GSTIN also sets the place of supply from its state code, without a lookup.
export default function GstinInput({
  value,
  onChange,
  onPlaceOfSupply,
  onFetched,
  className,
  placeholder,
}: {
  value: string;
  onChange: (gstin: string) => void;
  onPlaceOfSupply: (placeOfSupply: string) => void;
  onFetched: (details: GstinDetails) => void;
  className: string;
  placeholder?: string;
}) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const gstin = normalizeGstin(value);
  const ready = looksLikeGstin(gstin);

  function change(raw: string) {
    const next = normalizeGstin(raw);
    onChange(next);
    if (status.kind !== "loading") setStatus({ kind: "idle" });
    const pos = looksLikeGstin(next) ? placeOfSupplyFor(next) : null;
    if (pos) onPlaceOfSupply(pos);
  }

  async function fetchDetails() {
    if (!ready || status.kind === "loading") return;
    setStatus({ kind: "loading" });
    try {
      const result = await lookupGstin(gstin);
      if (!result.ok) return setStatus({ kind: "error", message: result.error });
      onFetched(result.details);
      setStatus({ kind: "done", details: result.details });
    } catch {
      setStatus({ kind: "error", message: "Could not fetch GSTIN details. Check the connection and try again." });
    }
  }

  const inactive = status.kind === "done" && status.details.status && status.details.status.toLowerCase() !== "active";

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <input
          className={`${className} min-w-0 flex-1 uppercase`}
          placeholder={placeholder}
          maxLength={15}
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        <button
          type="button"
          onClick={fetchDetails}
          disabled={!ready || status.kind === "loading"}
          title={ready ? "Fill name, address and place of supply from GST records" : "Enter a full 15-character GSTIN first"}
          className="shrink-0 rounded-md border border-foreground/20 px-3 text-xs font-semibold hover:bg-foreground/5 disabled:opacity-50"
        >
          {status.kind === "loading" ? "Fetching…" : "Fetch details"}
        </button>
      </div>
      {status.kind === "error" && (
        <p role="alert" className="text-xs font-medium text-danger">{status.message}</p>
      )}
      {status.kind === "done" && (
        <p role="status" className={`text-xs font-medium ${inactive ? "text-danger" : "text-foreground/60"}`}>
          {inactive
            ? `Filled from GST records, but this GSTIN is ${status.details.status}. Check with the customer before billing.`
            : `Filled from GST records${[status.details.status, status.details.taxpayerType].filter(Boolean).map((s) => ` · ${s}`).join("")}${
                status.details.tradeName && status.details.tradeName !== status.details.legalName ? ` · Trade name: ${status.details.tradeName}` : ""
              }`}
        </p>
      )}
    </div>
  );
}
