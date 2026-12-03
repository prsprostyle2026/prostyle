"use client";

import { useRef, useState, useTransition } from "react";
import { deleteTournament, setTournamentSwitch } from "../actions";

type Props = { id: string; name: string; published: boolean; registrationOpen: boolean; registrations: number };

// Edit, disable/enable, close/reopen registrations and delete, at the top of the staff tournament page.
export default function TournamentActions({ id, name, published, registrationOpen, registrations }: Props) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  const flip = (field: "published" | "registrationOpen", on: boolean, label: string) => {
    setError("");
    setBusy(label);
    start(async () => {
      const res = await setTournamentSwitch(id, field, on);
      if (res?.error) setError(res.error);
      setBusy("");
    });
  };

  const openEditor = () => {
    const d = document.getElementById("edit") as HTMLDetailsElement | null;
    if (!d) return;
    d.open = true;
    d.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const btn = "rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-60";
  return (
    <div className="mt-5">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={openEditor} className={`${btn} border-accent bg-accent font-bold text-accent-foreground hover:bg-accent-hover`}>
          Edit details
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (published && !confirm("Disable this tournament? It will be hidden from the public Our tournaments page and players can't register. You can enable it again any time.")) return;
            flip("published", !published, "published");
          }}
          className={`${btn} border-foreground/15 hover:bg-foreground/5`}
        >
          {busy === "published" ? "Saving…" : published ? "Disable tournament" : "Enable tournament"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => flip("registrationOpen", !registrationOpen, "registrationOpen")}
          className={`${btn} border-foreground/15 hover:bg-foreground/5`}
        >
          {busy === "registrationOpen" ? "Saving…" : registrationOpen ? "Close registrations" : "Reopen registrations"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setError("");
            dialog.current?.showModal();
          }}
          className={`${btn} border-danger text-danger hover:bg-danger/10`}
        >
          Delete tournament
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}

      <dialog ref={dialog} className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-2xl bg-background p-0 text-foreground shadow-xl backdrop:bg-black/50">
        <form
          className="space-y-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            const typed = String(new FormData(e.currentTarget).get("confirmName") ?? "");
            setError("");
            setBusy("delete");
            start(async () => {
              const res = await deleteTournament(id, typed);
              if (res?.error) setError(res.error);
              setBusy("");
            });
          }}
        >
          <h2 className="text-lg font-bold">Delete {name}?</h2>
          <p className="text-sm text-foreground/80">
            This deletes the tournament completely, including its poster and UPI QR image
            {registrations > 0 && (
              <>
                {" "}and <strong>all {registrations} player registration{registrations === 1 ? "" : "s"}</strong> with their Aadhaar cards and photos
              </>
            )}
            . It can&apos;t be undone.
          </p>
          {registrations > 0 && (
            <>
              <p className="text-sm text-foreground/80">
                To keep the players&apos; details but take it off the website, use <strong>Disable tournament</strong> instead. Download the CSV first if you need a copy.
              </p>
              <label className="block text-sm">
                <span className="mb-1 block font-semibold">Type the tournament name to confirm</span>
                <input name="confirmName" autoComplete="off" required placeholder={name} className="w-full rounded-lg border border-foreground/20 bg-background px-3 py-2" />
              </label>
            </>
          )}
          {error && busy === "" && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => dialog.current?.close()} className={`${btn} border-foreground/15 hover:bg-foreground/5`}>
              Cancel
            </button>
            <button type="submit" disabled={pending} className={`${btn} border-danger bg-danger font-bold text-white hover:opacity-90`}>
              {busy === "delete" ? "Deleting…" : "Delete for good"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
