const COLOURS = ["#f5c842", "#c9971c", "#16a34a", "#ffffff", "#dc2626", "#2563eb"];

// Confetti over the whole window when a player is sold. Each piece's place and timing come from its number.
export default function Celebration() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden motion-reduce:hidden" data-confetti>
      {Array.from({ length: 90 }, (_, i) => (
        <span
          key={i}
          className="confetti"
          style={{
            left: `${(i * 37) % 100}%`,
            background: COLOURS[i % COLOURS.length],
            width: 8 + (i % 4) * 2,
            height: 12 + (i % 3) * 5,
            animationDelay: `${((i * 53) % 90) / 100}s`,
            animationDuration: `${2.4 + ((i * 29) % 16) / 10}s`,
          }}
        />
      ))}
    </div>
  );
}

// Two knocks of the auctioneer's hammer, made here so there's no sound file to load.
export function hammer(ctx: AudioContext) {
  for (const at of [0, 0.22]) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.9, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }
}
