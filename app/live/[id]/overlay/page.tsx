import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPublicAuction } from "@/lib/auction";
import Overlay from "./Overlay";

export const metadata: Metadata = {
  title: "YouTube overlay: Prostyle Sports Wear",
  robots: { index: false, follow: false },
};

// See-through page, and sizes that follow the window: 1rem is 16px at 1920x1080 and shrinks or grows with the
// video, so everything written in rem fits any 16:9 size (and is limited by the narrower side of any other shape).
const FIT = `
html, body { background: transparent !important; overflow: hidden; }
html { font-size: min(calc(100vw / 120), calc(100vh / 67.5)); }
`;

// The auction as graphics to lay over a camera in OBS and similar, for YouTube Live. The streaming software isn't
// signed in, so like the live page it only works while the organiser has the public live page switched on.
export default function OverlayPage({ params }: PageProps<"/live/[id]/overlay">) {
  return (
    <>
      <style>{FIT}</style>
      <Suspense fallback={null}>
        <Content params={params} />
      </Suspense>
    </>
  );
}

async function Content({ params }: { params: PageProps<"/live/[id]/overlay">["params"] }) {
  const { id } = await params;
  const s = await getPublicAuction(id);
  if (!s) notFound();
  return <Overlay initial={s} stateUrl={`/live/${id}/state`} />;
}
