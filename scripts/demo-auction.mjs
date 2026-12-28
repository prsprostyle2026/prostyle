// A made-up tournament for showing the player auction: 100 players and 8 teams.
//
//   npm run demo:auction             add it, part way through: captains, 16 sold, 3 unsold
//   npm run demo:auction -- fresh    add it with only the captains in place
//   npm run demo:auction -- remove   take it all away
//
// Adding it again starts the demo over. Only tournaments made by this script are ever removed.
// It isn't published, so it never shows on the public site. The players are invented, their pictures
// are drawn here, and their phone numbers can't be dialled.
import { deflateSync } from "node:zlib";
import pg from "pg";

const MARK = "demo-auction-script"; // tournaments.created_by, how this script knows its own
const mode = process.argv[2] ?? "add";
if (!["add", "fresh", "remove"].includes(mode)) {
  console.error("Use: npm run demo:auction [-- fresh | remove]");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Add it to .env.local.");
  process.exit(1);
}

// ---- Pictures (PNG, drawn pixel by pixel so nothing extra is needed) ----
const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let c = 0xffffffff;
  for (const b of body) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// `layers`: [colour, distance(x, y)] from back to front; a point is inside where the distance is below 0.
function png(w, h, layers) {
  const raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = [255, 255, 255];
      for (const [colour, dist] of layers) {
        const a = Math.min(1, Math.max(0, 0.5 - dist(x, y))); // soft edge
        if (a) c = c.map((v, i) => v + (colour[i] - v) * a);
      }
      raw.set(c.map(Math.round), y * (w * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
const oval = (cx, cy, rx, ry) => (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
const box = (x0, y0, x1, y1) => (x, y) => Math.max(x0 - x, x - x1, y0 - y, y - y1);
const both = (a, b) => (x, y) => Math.max(a(x, y), b(x, y));
const SKIN = ["#8d5524", "#a86b3c", "#c68642", "#d9a066"].map(rgb);
const SKY = ["#dbeafe", "#dcfce7", "#fef3c7", "#fee2e2", "#ede9fe", "#cffafe"].map(rgb);
const KIT = ["#1d4ed8", "#047857", "#b91c1c", "#7c3aed", "#c2410c", "#0e7490", "#be185d", "#334155"].map(rgb);
const DARK = rgb("#1c1917");

function player(i) {
  const skin = SKIN[(i * 7) % 4], kit = KIT[(i * 5) % 8], line = rgb("#f5c842");
  const beard = i % 3 === 0, cap = i % 4 !== 1;
  return png(320, 400, [
    [SKY[i % 6], () => -1],
    [kit, oval(160, 400, 135, 125)],
    [line, both(oval(160, 400, 135, 125), (x) => Math.abs(Math.abs(x - 160) - 88) - 5)],
    [skin, box(132, 220, 188, 292)],
    [skin, oval(160, 288, 30, 18)],
    [skin, oval(92, 178, 13, 20)],
    [skin, oval(228, 178, 13, 20)],
    [DARK, oval(160, 150, 72, 72)],
    ...(beard ? [[DARK, oval(160, 190, 67, 80)]] : []),
    [skin, oval(160, 172, 64, beard ? 68 : 80)],
    [DARK, oval(136, 172, 6, 7)],
    [DARK, oval(184, 172, 6, 7)],
    [DARK, box(122, 152, 148, 157)],
    [DARK, box(172, 152, 198, 157)],
    [rgb("#7f1d1d"), both(oval(160, 208, 22, 12), (x, y) => 208 - y)],
    ...(cap ? [[kit, both(oval(160, 138, 76, 66), (x, y) => y - 138)], [line, oval(160, 104, 12, 12)], [DARK, oval(160, 139, 84, 9)]] : []),
  ]);
}
// A round badge with a cricket ball and a different band for each team.
function badge(i, main, trim) {
  const inside = oval(150, 150, 126, 126);
  const band = [
    (x, y) => Math.abs(x - y) - 26, (x) => Math.abs(x - 150) - 26, (x, y) => Math.abs(y - 150) - 26, (x, y) => Math.abs(x + y - 300) - 26,
    (x) => Math.abs(Math.abs(x - 150) - 74) - 14, (x, y) => Math.abs(Math.abs(y - 150) - 74) - 14, (x, y) => Math.abs(y - 90 - Math.abs(x - 150) * 0.8) - 18, (x, y) => Math.min(Math.abs(x - 150), Math.abs(y - 150)) - 16,
  ][i];
  return png(300, 300, [
    [rgb(trim), oval(150, 150, 146, 146)],
    [rgb(main), inside],
    [rgb(trim), both(inside, band)],
    [rgb("#ffffff"), oval(150, 150, 56, 56)],
    [rgb("#b91c1c"), oval(150, 150, 50, 50)],
    [rgb("#ffffff"), both(oval(150, 150, 50, 50), (x, y) => Math.abs(Math.hypot(x - 95, y - 150) - 62) - 2)],
  ]);
}

// ---- The made-up data ----
const FIRST = ["Aarav", "Vihaan", "Arjun", "Kabir", "Rohan", "Ishaan", "Karthik", "Naveen", "Suraj", "Manoj", "Imran", "Faizan", "Joel", "Nikhil", "Pranav", "Harish", "Deepak", "Varun", "Tejas", "Yash"];
const LAST = ["Shetty", "Gowda", "Reddy", "Nair", "Khan"];
const CITIES = ["Bengaluru", "Mysuru", "Hubballi", "Mangaluru", "Tumakuru", "Belagavi", "Davanagere", "Hassan"];
const CLUBS = ["", "Lakeside CC", "Sunrise CC", "", "Railway Colony XI", "Hilltop CC", "", "Old Town Strikers"];
const PRAISE = ["Player of the tournament, 2025 city league.", "Fastest fifty of the 2025 season (21 balls).", "18 wickets in 7 matches last season.", "Captained the district under-23 side.", ""];
const BOWLS = ["Right-arm fast", "Right-arm medium", "Right-arm off-spin", "Right-arm leg-spin", "Left-arm fast", "Left-arm orthodox spin"];
const TEAMS = [
  ["Royal Tuskers", "#1e3a8a", "#f5c842"], ["Garden City Kings", "#047857", "#fef3c7"], ["Deccan Falcons", "#7c2d12", "#fdba74"], ["Coastal Sharks", "#0e7490", "#e0f2fe"],
  ["Silk City Strikers", "#7c3aed", "#ede9fe"], ["Night Owls CC", "#111827", "#c9971c"], ["Red Fort Warriors", "#b91c1c", "#fee2e2"], ["Hill Country Hawks", "#c2410c", "#fff7ed"],
];
const OWNERS = ["Demo Owner One", "Demo Owner Two", "Demo Owner Three", "Demo Owner Four", "Demo Owner Five", "Demo Owner Six", "Demo Owner Seven", "Demo Owner Eight"];
// 36 batsmen, 32 bowlers, 20 all-rounders and 12 wicket-keepers, mixed through the numbers.
const MIX = "BWABWKBWABWABWBKWBABWKAWB".split("").map((c) => ({ B: "Batsman", W: "Bowler", A: "All-rounder", K: "Wicket-keeper batsman" })[c]);

const players = Array.from({ length: 100 }, (_, i) => {
  const role = MIX[i % 25];
  const grade = i < 8 || i % 9 === 0 ? "A" : i % 3 === 1 ? "B" : "C";
  return {
    no: i + 1, name: `${FIRST[i % 20]} ${LAST[(i + Math.floor(i / 20)) % 5]}`, role, grade,
    batting: i % 5 === 2 ? "Left-hand bat" : "Right-hand bat",
    bowling: role === "Bowler" || role === "All-rounder" ? BOWLS[i % 6] : "Does not bowl",
    city: CITIES[i % 8], club: CLUBS[(i * 3) % 8], praise: grade === "A" ? PRAISE[i % 5] : "",
    born: `${1990 + (i % 16)}-${String((i % 12) + 1).padStart(2, "0")}-15`,
  };
});

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const q = async (sql, args) => (await client.query(sql, args)).rows;
const upload = async (kind, data) =>
  (await q("INSERT INTO uploads (kind, content_type, file_name, size, data) VALUES ($1, 'image/png', 'demo.png', $2, $3) RETURNING id", [kind, data.length, data]))[0].id;

async function remove() {
  const old = await q("SELECT id, banner_id, upi_qr_id, auction_sponsor_id FROM tournaments WHERE created_by = $1 FOR UPDATE", [MARK]);
  for (const t of old) {
    const files = [t.banner_id, t.upi_qr_id, t.auction_sponsor_id];
    const regs = await q("DELETE FROM tournament_registrations WHERE tournament_id = $1 RETURNING aadhaar_id, photo_id, payment_proof_id, company_id_card_id", [t.id]);
    const teams = await q("DELETE FROM auction_teams WHERE tournament_id = $1 RETURNING logo_id", [t.id]);
    for (const r of [...regs, ...teams]) files.push(...Object.values(r));
    await q("DELETE FROM tournaments WHERE id = $1", [t.id]);
    await q("DELETE FROM uploads WHERE id = ANY($1)", [files.filter(Boolean)]);
  }
  return old.length;
}

async function add() {
  const [{ id: T }] = await q(
    `INSERT INTO tournaments (name, description, venue, starts_on, start_month, start_week, entry_fee, kind, published, registration_open, created_by,
                              auction_purse, auction_base_price, auction_increment, auction_min_squad, auction_max_squad, auction_timer, auction_steps, auction_role_min)
     VALUES ('Demo Premier League', 'Sample data for showing the player auction. The players are made up.', 'Demo ground', current_date + 30, NULL, NULL, 0, 'open', false, false, $1,
             10000, 100, 50, 11, 13, 20, $2, $3) RETURNING id`,
    [MARK, JSON.stringify([{ from: 1000, step: 100 }, { from: 2000, step: 200 }]), JSON.stringify({ Batsman: 3, Bowler: 3, "All-rounder": 1, "Wicket-keeper batsman": 1 })],
  );
  const grade = {};
  for (const [name, base] of [["A", 500], ["B", 200], ["C", 100]]) {
    grade[name] = (await q("INSERT INTO auction_categories (tournament_id, name, base_price) VALUES ($1, $2, $3) RETURNING id", [T, name, base]))[0].id;
  }
  const teams = [];
  for (const [i, [name, main, trim]] of TEAMS.entries()) {
    const logo = await upload("team_logo", badge(i, main, trim));
    teams.push((await q("INSERT INTO auction_teams (tournament_id, name, owner_name, logo_id, created_at) VALUES ($1, $2, $3, $4, now() + $5 * interval '1 second') RETURNING id", [T, name, OWNERS[i], logo, i]))[0].id);
  }
  const blank = png(40, 25, [[rgb("#e5e7eb"), () => -1]]); // stands in for the ID card every registration needs
  const ids = [];
  for (const p of players) {
    ids.push(
      (
        await q(
          `INSERT INTO tournament_registrations (tournament_id, reg_no, player_name, phone, email, aadhaar_id, photo_id, status, player_role, batting_style, bowling_style,
                                                 date_of_birth, city, previous_team, achievements, jersey_size, jersey_name, jersey_number, auction_category_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'confirmed', $8, $9, $10, $11, $12, $13, $14, 'L', $15, $16, $17) RETURNING id`,
          [T, p.no, p.name, `0000000${String(p.no).padStart(3, "0")}`, `player${p.no}@example.com`, await upload("aadhaar", blank), await upload("player_photo", player(p.no)),
            p.role, p.batting, p.bowling, p.born, p.city, p.club, p.praise, p.name.split(" ")[0].toUpperCase(), String(p.no), grade[p.grade]],
        )
      )[0].id,
    );
  }
  let minute = 0;
  const result = (no, status, team, price, as) =>
    q("UPDATE tournament_registrations SET auction_status = $2, auction_team_id = $3, sold_price = $4, auction_retained_as = $5, sold_at = now() - interval '2 hours' + $6 * interval '1 minute' WHERE id = $1", [
      ids[no - 1], status, team, price, as ?? null, minute++,
    ]);
  for (let i = 0; i < 8; i++) await result(i + 1, "sold", teams[i], 500, "captain");
  if (mode === "add") {
    // Prices a real auction could reach: at least the base price, and on the bid steps above.
    const sold = [[10, 1800], [19, 1400], [28, 2400], [37, 950], [46, 1600], [55, 1200], [64, 2200], [73, 1500], [11, 450], [14, 600], [17, 300], [20, 750], [23, 250], [26, 500], [29, 350], [32, 850]];
    for (const [i, [no, price]] of sold.entries()) await result(no, "sold", teams[(i * 3) % 8], price);
    for (const no of [9, 12, 15]) await result(no, "unsold", null, null);
    await q("UPDATE tournaments SET auction_last_result_id = $2 WHERE id = $1", [T, ids[31]]);
  }
  await q("UPDATE tournaments SET auction_updated_at = now() WHERE id = $1", [T]);
  return T;
}

try {
  await client.connect();
  await client.query("BEGIN");
  const removed = await remove();
  const id = mode === "remove" ? null : await add();
  await client.query("COMMIT");
  if (removed) console.log(`Removed the old demo tournament${removed > 1 ? "s" : ""}.`);
  else if (!id) console.log("There was no demo tournament to remove.");
  if (id) console.log(`Demo ready: ${players.length} players, ${TEAMS.length} teams.\nSign in as staff and open /auction/${id}`);
} catch (err) {
  await client.query("ROLLBACK").catch(() => {});
  console.error("Nothing was changed:", err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
