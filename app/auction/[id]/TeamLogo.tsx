// A team's logo, or its initials on a colour picked from the name when there's no logo. `size` is in px, or with
// `rem` the same size in rem, for the stream overlay that scales with the video.
const COLOURS = ["#b8871a", "#1d4ed8", "#047857", "#b91c1c", "#7c3aed", "#0e7490", "#c2410c", "#be185d", "#4d7c0f", "#334155"];

export default function TeamLogo({ name, url, size = 40, rem, className = "" }: { name: string; url: string | null; size?: number; rem?: boolean; className?: string }) {
  const len = (px: number) => (rem ? `${px / 16}rem` : px);
  const style = { width: len(size), height: len(size) };
  if (url) {
    return (
      // Padding in px: a % would be of the parent's width, and in a wide panel leaves no room for the image.
      // eslint-disable-next-line @next/next/no-img-element -- uploaded team logo
      <img src={url} alt="" style={{ ...style, padding: len(size * 0.06) }} className={`shrink-0 rounded-full bg-white object-contain ring-1 ring-black/10 ${className}`} />
    );
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      aria-hidden="true"
      style={{ ...style, background: COLOURS[h % COLOURS.length], fontSize: len(size * 0.38) }}
      className={`flex shrink-0 items-center justify-center rounded-full font-black text-white ring-1 ring-black/10 ${className}`}
    >
      {initials}
    </span>
  );
}
