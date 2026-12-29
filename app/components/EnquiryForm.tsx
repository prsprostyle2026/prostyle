"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ALL_PRODUCTS } from "@/lib/catalog";
import { whatsappHref } from "@/lib/contact";
import { isDesignNo } from "@/lib/designs";
import { LIMITS, MAX_ENQUIRY_FILES, OTHER_PRODUCT } from "@/lib/enquiry-options";
import { PRODUCT_PAGES } from "@/lib/product-pages";
import { AADHAAR_TYPES as FILE_TYPES, MAX_FILE_BYTES } from "@/lib/tournament-options";
import { submitEnquiry, type EnquiryState } from "../enquiry-actions";
import { shrinkImage } from "./shrinkImage";

const inputCls =
  "w-full rounded-md border border-foreground/15 bg-background px-3 py-2.5 text-sm outline-none focus:border-accent focus:ring-2 focus:ring-accent/30";

// Public wholesale enquiry form on the home page (/). Saved to the database; staff follow up at /enquiries.
type Groups = { label: string; products: string[] }[];

export default function EnquiryForm({ groups }: { groups: Groups }) {
  const [round, setRound] = useState(0); // "Send another enquiry" starts a fresh form
  return <Form key={round} groups={groups} onAgain={() => setRound((n) => n + 1)} />;
}

// Starts a WhatsApp chat with the details they just sent, so they can carry on there.
function whatsappMessage(v: Record<string, string>) {
  return [
    `Hi Prostyle, I'm ${v.name}. I just sent an enquiry on your website.`,
    v.organisation && `Team / organisation: ${v.organisation}`,
    v.product && `Product: ${v.product}`,
    v.quantity && `Quantity: ${v.quantity}`,
    v.message && v.message.slice(0, 500),
  ].filter(Boolean).join("\n");
}

function Form({ groups, onAgain }: { groups: Groups; onAgain: () => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [state, formAction, pending] = useActionState(async (prev: EnquiryState, fd: FormData): Promise<EnquiryState> => {
    for (const f of files) fd.append("files", f);
    try {
      return await submitEnquiry(prev, fd);
    } catch {
      const values = Object.fromEntries([...fd].filter((x): x is [string, string] => typeof x[1] === "string"));
      return { ok: false, error: "This couldn't be sent. Check your connection and try again.", values };
    }
  }, undefined);
  const message = useRef<HTMLTextAreaElement>(null);
  const product = useRef<HTMLSelectElement>(null);

  // Kept here rather than in the file field, so they aren't lost if the form comes back with an error.
  async function addFiles(input: HTMLInputElement) {
    const chosen = [...(input.files ?? [])];
    input.value = "";
    const small = await Promise.all(chosen.map((f) => shrinkImage(f, 2000, 0.9)));
    const wrong = small.find((f) => !(FILE_TYPES as readonly string[]).includes(f.type) || f.size > MAX_FILE_BYTES);
    const all = [...files, ...small.filter((f) => f !== wrong)];
    setFileError(
      wrong ? `${wrong.name} can't be added. Use a JPG, PNG, WebP or PDF under 5 MB, or send it on WhatsApp.`
      : all.length > MAX_ENQUIRY_FILES ? `You can add up to ${MAX_ENQUIRY_FILES} files.` : "",
    );
    setFiles(all.slice(0, MAX_ENQUIRY_FILES));
  }

  // Coming from "Enquire about this design" (/?design=17#enquire): start the message for them.
  // From a product page (/?product=cricket-jerseys#enquire): choose that product.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const page = PRODUCT_PAGES.find((p) => p.slug === params.get("product"));
    const name = page && ALL_PRODUCTS.find((p) => p.code === page.code)?.name;
    if (name && product.current) product.current.value = name;
    const design = params.get("design");
    if (isDesignNo(design) && message.current && !message.current.value) {
      message.current.value = `I'm interested in Design ${design} from your catalogue. `;
    }
  }, []);

  if (state?.ok) {
    return (
      <div role="status" className="rounded-2xl border border-accent/40 bg-background p-6">
        <p className="text-lg font-bold">Thank you{state.name ? `, ${state.name}` : ""}!</p>
        <p className="mt-2 text-sm text-foreground/70">
          We&apos;ve received your enquiry{state.files ? ` and ${state.files === 1 ? "your file" : `${state.files} files`}` : ""} and will call you back shortly with a mock-up and price.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
          <a href={whatsappHref(whatsappMessage(state.values))} target="_blank" rel="noopener noreferrer" className="rounded-md bg-[#25D366] px-5 py-3 text-sm font-bold text-black hover:bg-[#1ebe5b]">
            Continue on WhatsApp
          </a>
          <button type="button" onClick={onAgain} className="text-sm font-semibold text-accent-ink hover:underline">
            Send another enquiry
          </button>
        </div>
        <p className="mt-3 text-xs text-foreground/60">Your details are already typed in the message. You can add more photos or a voice note there.</p>
      </div>
    );
  }

  const v = state?.ok === false ? state.values : undefined;
  return (
    <form action={formAction} className="space-y-3 rounded-2xl border border-foreground/10 bg-background p-5 sm:p-6">
      <p className="text-lg font-bold">Send an enquiry</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Your name" required>
          <input name="name" required maxLength={LIMITS.name} autoComplete="name" defaultValue={v?.name} className={inputCls} />
        </Field>
        <Field label="Mobile number" required>
          <input name="phone" type="tel" required inputMode="tel" maxLength={20} autoComplete="tel" placeholder="10-digit mobile" defaultValue={v?.phone} className={inputCls} />
        </Field>
        <Field label="Team / organisation">
          <input name="organisation" maxLength={LIMITS.organisation} autoComplete="organization" defaultValue={v?.organisation} className={inputCls} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" maxLength={LIMITS.email} autoComplete="email" defaultValue={v?.email} className={inputCls} />
        </Field>
        <Field label="Product">
          {/* The key makes a new list after an error: React clears the choice otherwise. */}
          <select key={v?.product} ref={product} name="product" defaultValue={v?.product ?? ""} className={inputCls}>
            <option value="">Choose…</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.products.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </optgroup>
            ))}
            <option>{OTHER_PRODUCT}</option>
          </select>
        </Field>
        <Field label="Approx. quantity">
          <input name="quantity" type="number" min={1} step={1} inputMode="numeric" placeholder="e.g. 25" defaultValue={v?.quantity} className={inputCls} />
        </Field>
      </div>
      <Field label="Message">
        <textarea
          ref={message}
          name="message"
          rows={3}
          maxLength={LIMITS.message}
          placeholder="Sport, fabric, colours, sizes, when you need it…"
          defaultValue={v?.message}
          className={inputCls}
        />
      </Field>
      <div>
        <label className="flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-md border border-dashed border-foreground/30 px-3 py-3 text-sm focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30 hover:bg-foreground/3">
          <span className="font-semibold">Add your logo or a reference photo</span>
          <span className="text-xs text-foreground/60">Up to {MAX_ENQUIRY_FILES}: JPG, PNG, WebP or PDF</span>
          <input type="file" multiple accept={FILE_TYPES.join(",")} onChange={(e) => addFiles(e.currentTarget)} className="sr-only" />
        </label>
        {files.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {files.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">{f.name}</span>
                <button type="button" onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label={`Remove ${f.name}`} className="shrink-0 px-2 py-1 font-semibold text-danger hover:underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {fileError && <p role="alert" className="mt-1.5 text-sm font-medium text-danger">{fileError}</p>}
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {state?.ok === false && (
        <p role="alert" className="text-sm font-medium text-danger">{state.error}</p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-accent px-6 py-3 text-sm font-bold text-accent-foreground shadow-sm hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Sending…" : "Send enquiry"}
      </button>
    </form>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-foreground/70">
        {label}
        {required && <span className="text-danger"> *</span>}
      </span>
      {children}
    </label>
  );
}
