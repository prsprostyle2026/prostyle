-- Database schema. Safe to run repeatedly: npm run db:setup
-- Tables are created if missing; later additions are ALTERs so existing data is kept.

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  gstin           text NOT NULL DEFAULT '',
  phone           text NOT NULL DEFAULT '',
  email           text NOT NULL DEFAULT '',
  details         text NOT NULL DEFAULT '',
  place_of_supply text NOT NULL DEFAULT '29-KARNATAKA',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
-- Who created / last changed each customer (full history is in audit_log).
ALTER TABLE customers ADD COLUMN IF NOT EXISTS created_by text NOT NULL DEFAULT '';
ALTER TABLE customers ADD COLUMN IF NOT EXISTS updated_by text NOT NULL DEFAULT '';

-- Balance carried over from before the app (e.g. an old ledger book): positive = the customer
-- owes us, negative = we hold their advance/credit. It is the first entry on their account.
ALTER TABLE customers ADD COLUMN IF NOT EXISTS opening_balance numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS opening_balance_date date;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS opening_balance_note text NOT NULL DEFAULT '';

-- Same name (any case) = same customer.
CREATE UNIQUE INDEX IF NOT EXISTS customers_name_lower_idx ON customers (lower(name));

-- One customer per phone number. Compares the last 10 digits, so
-- "+91 98450 12345", "098450-12345" and "9845012345" count as the same number.
CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_idx
  ON customers (right(regexp_replace(phone, '\D', '', 'g'), 10))
  WHERE phone <> '';

-- ---------------------------------------------------------------------------
-- Staff. Manage with: npm run staff
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS staff_users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL UNIQUE CHECK (username = lower(username) AND username <> ''),
  password_hash text NOT NULL,
  active        boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
-- Root staff can add, disable/enable and reset passwords for other staff.
-- Grant with: npm run staff -- make-root <username>
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS is_root boolean NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------------
-- Documents: quotations, proforma invoices, invoices and customer bills.
-- (The table is called "bills" for historical reasons.)
-- Only Invoices and Customer Bills that are not voided count toward balances.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bills (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number           text NOT NULL UNIQUE,
  customer_id      uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  bill_date        date NOT NULL,
  due_date         date,
  customer         jsonb NOT NULL,          -- name/phone/etc. as printed
  items            jsonb NOT NULL,          -- [{name, hsn, rate, qty, gst}]
  apply_gst        boolean NOT NULL,
  round_off        boolean NOT NULL,
  taxable          numeric(12,2) NOT NULL,
  tax              numeric(12,2) NOT NULL,
  total            numeric(12,2) NOT NULL CHECK (total >= 0),
  paid             numeric(12,2) NOT NULL DEFAULT 0 CHECK (paid >= 0),
  previous_balance numeric(12,2) NOT NULL,  -- customer's balance when it was saved (history only)
  payment_note     text NOT NULL DEFAULT '',
  created_by       text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bills_customer_idx ON bills (customer_id);

ALTER TABLE bills ADD COLUMN IF NOT EXISTS doc_type text NOT NULL DEFAULT 'Customer Bill';
ALTER TABLE bills DROP CONSTRAINT IF EXISTS bills_doc_type_check;
ALTER TABLE bills ADD CONSTRAINT bills_doc_type_check
  CHECK (doc_type IN ('Quotation', 'Proforma Invoice', 'Invoice', 'Customer Bill'));

-- Numbering: <PREFIX>/<financial year>/<seq>, e.g. INV/2026-27/001. Assigned by the
-- server, never typed, so invoice numbers run without gaps within a financial year.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS financial_year text;   -- '2026-27'; null for old numbers
ALTER TABLE bills ADD COLUMN IF NOT EXISTS seq integer;

-- What was printed, so a saved document reprints exactly.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS business jsonb;        -- seller name/GSTIN/address/bank
ALTER TABLE bills ADD COLUMN IF NOT EXISTS signature text;        -- null = default stamp; else image data URL

ALTER TABLE bills ADD COLUMN IF NOT EXISTS updated_by text;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS updated_at timestamptz;

-- Voiding keeps the record (and its number) but removes it from balances and reports.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS voided_at timestamptz;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS voided_by text;
ALTER TABLE bills ADD COLUMN IF NOT EXISTS void_reason text;

-- A quotation/proforma converted into an invoice/customer bill.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS converted_from uuid REFERENCES bills(id);
CREATE INDEX IF NOT EXISTS bills_converted_from_idx ON bills (converted_from);
CREATE INDEX IF NOT EXISTS bills_date_idx ON bills (bill_date);

-- Who took the money paid on this document (PRS, Suresh, Pavan, Rambabu). Null when nothing
-- was paid. Used by the "Received by" report only; never printed.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS received_by text;
-- How the money paid on this document was paid (Cash, UPI, Card...). Null when nothing was paid.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS payment_method text;
-- Discount given on this document at billing: reduces what the customer owes, like the amount paid,
-- but no money was received for it. It doesn't change the total, taxable value or tax.
ALTER TABLE bills ADD COLUMN IF NOT EXISTS discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0);

-- Last number used per document type and financial year.
CREATE TABLE IF NOT EXISTS doc_counters (
  doc_type       text NOT NULL,
  financial_year text NOT NULL,
  last_seq       integer NOT NULL,
  PRIMARY KEY (doc_type, financial_year)
);

-- ---------------------------------------------------------------------------
-- Payments a customer makes outside a bill (e.g. paying off their balance).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customer_payments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  amount      numeric(12,2) NOT NULL CHECK (amount > 0),
  paid_on     date NOT NULL,
  method      text NOT NULL DEFAULT '',
  note        text NOT NULL DEFAULT '',
  created_by  text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_payments_customer_idx ON customer_payments (customer_id);
ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS voided_at timestamptz;
ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS voided_by text;
ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS void_reason text;
-- Who took the money (PRS, Suresh, Pavan, Rambabu). Null for payments recorded before this existed.
ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS received_by text;
-- Discount given along with this payment: no money was received for it, but it reduces what the
-- customer owes. The payment settles amount + discount.
ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS discount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0);
CREATE INDEX IF NOT EXISTS customer_payments_paid_on_idx ON customer_payments (paid_on);

-- ---------------------------------------------------------------------------
-- Audit log: who did what to a customer's records, and when. No foreign key,
-- so the history survives even if the customer is deleted.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id          bigserial PRIMARY KEY,
  customer_id uuid,
  entity      text NOT NULL,          -- 'customer' | 'bill' | 'payment'
  entity_id   text NOT NULL,
  action      text NOT NULL,          -- 'created' | 'updated' | 'deleted' | 'voided' | 'converted'
  summary     text NOT NULL,          -- human-readable, e.g. "Invoice INV/2026-27/004 for ₹1,200.00"
  changes     jsonb,                  -- for updates: {"Phone": {"from": "...", "to": "..."}}
  actor       text NOT NULL,
  at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_customer_idx ON audit_log (customer_id, at DESC);
CREATE INDEX IF NOT EXISTS audit_log_at_idx ON audit_log (at DESC);
CREATE INDEX IF NOT EXISTS audit_log_entity_idx ON audit_log (entity, entity_id);

-- ---------------------------------------------------------------------------
-- "Notify me" sign-ups from the public launch page. One row per email (any case).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notify_signups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL CHECK (length(email) BETWEEN 3 AND 254),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS notify_signups_email_idx ON notify_signups (lower(email));
CREATE INDEX IF NOT EXISTS notify_signups_created_idx ON notify_signups (created_at DESC);

-- ---------------------------------------------------------------------------
-- Wholesale enquiries from the public /home page. Staff follow each one up:
-- who attended it, the result, and a note. Every change goes to audit_log
-- (entity 'enquiry').
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enquiries (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  phone        text NOT NULL CHECK (length(phone) BETWEEN 10 AND 20),
  email        text NOT NULL DEFAULT '' CHECK (length(email) <= 254),
  organisation text NOT NULL DEFAULT '' CHECK (length(organisation) <= 120),
  product      text NOT NULL DEFAULT '' CHECK (length(product) <= 80),
  quantity     integer CHECK (quantity IS NULL OR quantity BETWEEN 1 AND 1000000),
  message      text NOT NULL DEFAULT '' CHECK (length(message) <= 2000),
  attended_by  text,                 -- one of lib/receivers.ts; null = not attended yet
  attended_at  timestamptz,
  result       text,                 -- one of ENQUIRY_RESULTS in lib/enquiries.ts
  result_note  text NOT NULL DEFAULT '' CHECK (length(result_note) <= 1000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   text
);
CREATE INDEX IF NOT EXISTS enquiries_created_idx ON enquiries (created_at DESC);

-- ---------------------------------------------------------------------------
-- Balances. These views are the one place balances are calculated.
-- When changing a view, only add columns at the end (Postgres can't drop or
-- reorder view columns in place).
-- ---------------------------------------------------------------------------

-- Every entry on a customer's account: debit = billed, credit = paid (including any discount given
-- with the bill or payment; the discount column says how much of the credit that is).
-- The opening balance (if any) comes first: created_at '-infinity' sorts it before anything
-- else on its date. entry_id is the customer's id. Casts keep the column types unchanged.
CREATE OR REPLACE VIEW customer_ledger_entries AS
SELECT customer_id, 'bill'::text AS kind, id AS entry_id, doc_type, number AS ref,
       bill_date AS entry_date, created_at, total AS debit, (paid + discount)::numeric(12,2) AS credit, payment_note AS note,
       discount
FROM bills
WHERE doc_type IN ('Invoice', 'Customer Bill') AND voided_at IS NULL
UNION ALL
SELECT customer_id, 'payment'::text, id, NULL, method, paid_on, created_at, 0, (amount + discount)::numeric(12,2), note, discount
FROM customer_payments
WHERE voided_at IS NULL
UNION ALL
SELECT id, 'opening'::text, id, NULL, 'Opening balance', coalesce(opening_balance_date, created_at::date),
       '-infinity'::timestamptz, greatest(opening_balance, 0)::numeric,
       greatest(-opening_balance, 0)::numeric(12,2), opening_balance_note, 0
FROM customers
WHERE opening_balance <> 0;

-- Same entries with the running balance after each one (positive = customer owes us).
CREATE OR REPLACE VIEW customer_ledger AS
SELECT e.customer_id, e.kind, e.entry_id, e.doc_type, e.ref, e.entry_date, e.created_at, e.debit, e.credit, e.note,
       sum(e.debit - e.credit) OVER (PARTITION BY e.customer_id
                                     ORDER BY e.entry_date, e.created_at, e.entry_id
                                     ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS balance,
       e.discount
FROM customer_ledger_entries e;

-- Totals per customer:
-- pending = opening balance + (Invoices + Customer Bills) - paid on them - separate payments
--           - discounts given on either.
CREATE OR REPLACE VIEW customer_balances AS
SELECT c.id AS customer_id,
       coalesce(b.billed, 0)        AS billed,
       coalesce(b.paid_on_bills, 0) AS paid_on_bills,
       coalesce(p.payments, 0)      AS payments,
       c.opening_balance + coalesce(b.billed, 0) - coalesce(b.paid_on_bills, 0) - coalesce(p.payments, 0)
         - coalesce(b.discounts, 0) - coalesce(p.discounts, 0) AS pending,
       coalesce(b.bill_count, 0)    AS bill_count,
       coalesce(b.invoice_count, 0) AS invoice_count,
       coalesce(b.customer_bill_count, 0) AS customer_bill_count,
       c.opening_balance            AS opening_balance,
       coalesce(b.discounts, 0) + coalesce(p.discounts, 0) AS discounts
FROM customers c
LEFT JOIN (SELECT customer_id, sum(total) AS billed, sum(paid) AS paid_on_bills, sum(discount) AS discounts, count(*)::int AS bill_count,
                  (count(*) FILTER (WHERE doc_type = 'Invoice'))::int AS invoice_count,
                  (count(*) FILTER (WHERE doc_type = 'Customer Bill'))::int AS customer_bill_count
           FROM bills
           WHERE doc_type IN ('Invoice', 'Customer Bill') AND voided_at IS NULL
           GROUP BY customer_id) b ON b.customer_id = c.id
LEFT JOIN (SELECT customer_id, sum(amount) AS payments, sum(discount) AS discounts
           FROM customer_payments
           WHERE voided_at IS NULL
           GROUP BY customer_id) p ON p.customer_id = c.id;

-- ---------------------------------------------------------------------------
-- Cricket tournaments we organise (public page /tournaments; staff manage them
-- at /manage/tournaments) and player registrations for them.
-- ---------------------------------------------------------------------------

-- Uploaded files, kept in the database so they work wherever the app is hosted.
-- Banners and UPI QR codes are public; Aadhaar cards, player photos and payment screenshots are staff-only.
CREATE TABLE IF NOT EXISTS uploads (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind         text NOT NULL CHECK (kind IN ('tournament_banner', 'upi_qr', 'aadhaar', 'player_photo')),
  content_type text NOT NULL,
  file_name    text NOT NULL DEFAULT '',
  size         int  NOT NULL,
  data         bytea NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tournaments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL,
  description    text NOT NULL DEFAULT '',
  venue          text NOT NULL DEFAULT '',
  starts_on      date NOT NULL,
  ends_on        date,
  register_by    date,                          -- last day to register (inclusive)
  entry_fee      numeric(12,2) NOT NULL DEFAULT 0 CHECK (entry_fee >= 0),
  upi_id         text NOT NULL DEFAULT '',
  banner_id      uuid REFERENCES uploads(id),
  upi_qr_id      uuid REFERENCES uploads(id),
  registration_open boolean NOT NULL DEFAULT true,
  published      boolean NOT NULL DEFAULT true, -- hidden from the public page when false
  created_by     text NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     text,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournaments_starts_on_idx ON tournaments (starts_on DESC);

CREATE TABLE IF NOT EXISTS tournament_registrations (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  player_name    text NOT NULL,
  phone          text NOT NULL,
  email          text NOT NULL,
  aadhaar_id     uuid REFERENCES uploads(id),
  photo_id       uuid NOT NULL REFERENCES uploads(id),
  payment_ref    text NOT NULL DEFAULT '',       -- UPI transaction / UTR number the player paid with
  status         text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  status_note    text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     text,
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_registrations_tournament_idx ON tournament_registrations (tournament_id, created_at DESC);
-- One registration per mobile number per tournament. Icon players added at the auction without registering
-- have no mobile number ('') and no Aadhaar card.
DROP INDEX IF EXISTS tournament_registrations_phone_idx;
CREATE UNIQUE INDEX IF NOT EXISTS tournament_registrations_mobile_idx ON tournament_registrations (tournament_id, phone) WHERE phone <> '';
ALTER TABLE tournament_registrations ALTER COLUMN aadhaar_id DROP NOT NULL;
-- Cricket profile collected at registration, used for the player auction.
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS player_role    text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS batting_style  text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS bowling_style  text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS date_of_birth  date;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS city           text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS jersey_size    text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS jersey_name    text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS jersey_number  text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS previous_team  text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS achievements   text NOT NULL DEFAULT '';
-- Payment screenshot uploaded by the player (staff-only), and a per-tournament switch for the jersey questions.
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS payment_proof_id uuid REFERENCES uploads(id);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS jersey_enabled boolean NOT NULL DEFAULT true;

-- Tournament users: logins staff create for a tournament's organisers. They can only see the
-- registrations and documents of the tournaments they're given, and none of the staff pages.
ALTER TABLE staff_users ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'staff' CHECK (role IN ('staff', 'tournament'));
CREATE TABLE IF NOT EXISTS tournament_user_access (
  user_id        uuid NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  granted_by     text NOT NULL,
  granted_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tournament_id)
);
CREATE INDEX IF NOT EXISTS tournament_user_access_tournament_idx ON tournament_user_access (tournament_id);

-- Corporate tournaments: a company registers a whole team in one form and pays the entry fee
-- per team. Each player still has a row in tournament_registrations, linked to the team, with
-- their employee ID and company ID card. Staff confirm or reject the team as a whole.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'open' CHECK (kind IN ('open', 'corporate'));
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS team_min_players int NOT NULL DEFAULT 11 CHECK (team_min_players BETWEEN 1 AND 30);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS team_max_players int NOT NULL DEFAULT 15 CHECK (team_max_players BETWEEN 1 AND 30);
CREATE TABLE IF NOT EXISTS tournament_teams (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id    uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  company_name     text NOT NULL,
  team_name        text NOT NULL,
  contact_name     text NOT NULL,
  contact_phone    text NOT NULL,
  contact_email    text NOT NULL DEFAULT '',
  payment_ref      text NOT NULL DEFAULT '',
  payment_proof_id uuid REFERENCES uploads(id),
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
  status_note      text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_by       text,
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_teams_tournament_idx ON tournament_teams (tournament_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS tournament_teams_name_idx ON tournament_teams (tournament_id, lower(company_name), lower(team_name));
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS team_id            uuid REFERENCES tournament_teams(id) ON DELETE CASCADE;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS employee_id        text NOT NULL DEFAULT '';
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS company_id_card_id uuid REFERENCES uploads(id);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS is_captain         boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS tournament_registrations_team_idx ON tournament_registrations (team_id);

-- Player auctions for open tournaments. An auctioneer (staff, or the tournament's organiser
-- login) runs the auction from /auction/<tournament id>; owners bid in the room. Purses and
-- bids are in points. Only confirmed registrations go into the auction pool.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_purse      int NOT NULL DEFAULT 10000 CHECK (auction_purse > 0);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_base_price int NOT NULL DEFAULT 100 CHECK (auction_base_price > 0);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_increment  int NOT NULL DEFAULT 50 CHECK (auction_increment > 0);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_min_squad  int NOT NULL DEFAULT 11 CHECK (auction_min_squad BETWEEN 0 AND 40);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_max_squad  int NOT NULL DEFAULT 15 CHECK (auction_max_squad BETWEEN 1 AND 40);
CREATE TABLE IF NOT EXISTS auction_teams (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name           text NOT NULL,
  owner_name     text NOT NULL DEFAULT '',
  owner_phone    text NOT NULL DEFAULT '',
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS auction_teams_name_idx ON auction_teams (tournament_id, lower(name));
-- The player on the block and the highest bid so far (null when nobody is on the block).
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_player_id uuid REFERENCES tournament_registrations(id) ON DELETE SET NULL;
-- Each player's result: available (not auctioned yet), sold (to a team, for a price) or unsold.
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_status  text NOT NULL DEFAULT 'available'
  CHECK (auction_status IN ('available', 'sold', 'unsold'));
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_team_id uuid REFERENCES auction_teams(id);
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS sold_price      int;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS sold_at         timestamptz;
-- Every bid, so the auctioneer can undo a mis-click. The latest bid for the player on the block is the current bid.
CREATE TABLE IF NOT EXISTS auction_bids (
  id               bigserial PRIMARY KEY,
  tournament_id    uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  registration_id  uuid NOT NULL REFERENCES tournament_registrations(id) ON DELETE CASCADE,
  team_id          uuid NOT NULL REFERENCES auction_teams(id) ON DELETE CASCADE,
  amount           int NOT NULL CHECK (amount > 0),
  actor            text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auction_bids_player_idx ON auction_bids (registration_id, id DESC);
-- The latest sale or unsold call, for the big screen's SOLD / UNSOLD banner.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_last_result_id uuid REFERENCES tournament_registrations(id) ON DELETE SET NULL;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_updated_at timestamptz;

-- When the exact start date isn't fixed yet, a tournament starts in a week of a month
-- ("2nd week of Jan 2027"). Every tournament has the month and week; the exact date is optional
-- and, when given, the month and week are worked out from it.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS start_month date;   -- first day of the month
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS start_week  int CHECK (start_week BETWEEN 1 AND 4);
UPDATE tournaments SET start_month = date_trunc('month', starts_on)::date, start_week = least(4, (extract(day FROM starts_on)::int + 6) / 7)
  WHERE start_month IS NULL AND starts_on IS NOT NULL;
ALTER TABLE tournaments ALTER COLUMN starts_on DROP NOT NULL;

-- Every kind of upload. Kept in one place: re-running this file re-applies it, so an older, shorter
-- list here would reject files already stored. Team logos are public, like tournament banners.
ALTER TABLE uploads DROP CONSTRAINT IF EXISTS uploads_kind_check;
ALTER TABLE uploads ADD CONSTRAINT uploads_kind_check
  CHECK (kind IN ('tournament_banner', 'upi_qr', 'aadhaar', 'player_photo', 'payment_proof', 'company_id_card', 'team_logo', 'sponsor_logo', 'delivered_design', 'enquiry_file'));
ALTER TABLE auction_teams ADD COLUMN IF NOT EXISTS logo_id uuid REFERENCES uploads(id);

-- Registration number for players of open (auction) tournaments: 1, 2, 3... per tournament, in the
-- order they registered. Used to find players at the auction. Never reused; corporate team
-- players don't get one.
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS reg_no int;
UPDATE tournament_registrations r SET reg_no = n.rn
  FROM (SELECT id, row_number() OVER (PARTITION BY tournament_id ORDER BY created_at, id) AS rn
        FROM tournament_registrations WHERE team_id IS NULL) n
  WHERE r.id = n.id AND r.reg_no IS NULL
    AND NOT EXISTS (SELECT 1 FROM tournament_registrations x WHERE x.tournament_id = r.tournament_id AND x.reg_no IS NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS tournament_registrations_reg_no_idx ON tournament_registrations (tournament_id, reg_no);

-- GSTIN lookups from Cashfree, kept so the same GSTIN isn't paid for twice. Reused for 30 days
-- (see app/bill/gstin-lookup.ts); response is Cashfree's reply as received.
CREATE TABLE IF NOT EXISTS gstin_lookups (
  gstin      text PRIMARY KEY,
  response   jsonb NOT NULL,
  fetched_by text NOT NULL,
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- Auction extras.
-- Clock: seconds allowed per bid (0 = no clock) and when it was last restarted (null = stopped).
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_timer      int NOT NULL DEFAULT 20 CHECK (auction_timer BETWEEN 0 AND 300);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_timer_from timestamptz;
-- Bigger bid steps at higher prices: [{"from": 1000, "step": 100}], lowest price first.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_steps      jsonb NOT NULL DEFAULT '[]';
-- Fewest of each player type a squad should have: {"Bowler": 3}. Shown as a reminder, not enforced.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_role_min   jsonb NOT NULL DEFAULT '{}';
-- What the big screen shows between players, and the break message and sponsor logo.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_screen     text NOT NULL DEFAULT 'live' CHECK (auction_screen IN ('live', 'break', 'top', 'squads'));
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_break_text text NOT NULL DEFAULT '';
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_sponsor_id uuid REFERENCES uploads(id);
-- Public live page (/live/<id>), and owners bidding from their own phones (/bid/<key>). Both off until switched on.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_public     boolean NOT NULL DEFAULT false;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_owner_bids boolean NOT NULL DEFAULT false;
-- The secret in a team's private bidding link. A new one stops the old link.
ALTER TABLE auction_teams ADD COLUMN IF NOT EXISTS bid_key text UNIQUE;
-- Optional player categories, each with an optional base price. A player's own base price comes first,
-- then their category's, then the auction's.
CREATE TABLE IF NOT EXISTS auction_categories (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id  uuid NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name           text NOT NULL,
  base_price     int CHECK (base_price > 0),
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS auction_categories_name_idx ON auction_categories (tournament_id, lower(name));
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_category_id uuid REFERENCES auction_categories(id) ON DELETE SET NULL;
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_base_price  int CHECK (auction_base_price > 0);
-- Set when a player went straight into a team without bidding.
ALTER TABLE tournament_registrations ADD COLUMN IF NOT EXISTS auction_retained_as text CHECK (auction_retained_as IN ('captain', 'icon', 'owner', 'retained'));
CREATE INDEX IF NOT EXISTS tournament_registrations_photo_idx ON tournament_registrations (photo_id);

-- Public list of the confirmed players (/players/<id>), for owners to study before the auction. Off until switched on.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_player_list boolean NOT NULL DEFAULT false;

-- Photos of recently completed work, added by staff at /manage/designs. The home page shows the latest
-- ones once there are enough (see lib/recent-designs.ts). Photos are compressed before they are stored.
CREATE TABLE IF NOT EXISTS recent_designs (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_id     uuid NOT NULL REFERENCES uploads(id),
  width        int  NOT NULL,
  height       int  NOT NULL,
  title        text NOT NULL DEFAULT '',
  delivered_on date NOT NULL,
  shown        boolean NOT NULL DEFAULT true,
  created_by   text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recent_designs_latest_idx ON recent_designs (delivered_on DESC, created_at DESC);

-- More auction options, all optional.
-- What unsold players start at when they come back (null = their usual base price).
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_unsold_base int CHECK (auction_unsold_base > 0);
-- Teams must keep the base price for the rest of their fewest players.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_reserve     boolean NOT NULL DEFAULT true;
-- Owners' phones can't bid once the clock reaches 0. The auctioneer always can.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_stop_late   boolean NOT NULL DEFAULT false;
-- Ask "are you sure?" before sold and unsold.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_confirm     boolean NOT NULL DEFAULT true;
-- A team's own purse, when it isn't the same as everyone's.
ALTER TABLE auction_teams ADD COLUMN IF NOT EXISTS purse int CHECK (purse > 0);
-- Most players one team can have from a category.
ALTER TABLE auction_categories ADD COLUMN IF NOT EXISTS max_per_team int CHECK (max_per_team BETWEEN 1 AND 40);
-- The team the auctioneer is showing on the live screens, until the auction moves on.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auction_show_team_id uuid REFERENCES auction_teams(id) ON DELETE SET NULL;

-- Designer logins: staff create them at /manage/designs. They only see /my-designs, where they add photos
-- that wait for staff to approve before anyone else sees them. Photos staff add are approved straight away.
ALTER TABLE staff_users DROP CONSTRAINT IF EXISTS staff_users_role_check;
ALTER TABLE staff_users ADD CONSTRAINT staff_users_role_check CHECK (role IN ('staff', 'tournament', 'designer'));
ALTER TABLE recent_designs ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected'));
ALTER TABLE recent_designs ADD COLUMN IF NOT EXISTS review_note text NOT NULL DEFAULT '';  -- why it was rejected, shown to the designer
ALTER TABLE recent_designs ADD COLUMN IF NOT EXISTS reviewed_by text;
ALTER TABLE recent_designs ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;
CREATE INDEX IF NOT EXISTS recent_designs_image_idx ON recent_designs (image_id);

-- Photos and logos sent with a website enquiry. Only staff can open them.
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS file_ids uuid[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS uploads_enquiry_idx ON uploads (created_at) WHERE kind = 'enquiry_file';

-- Visitor counts for the public pages: one row per day, event and page. Nothing about the visitor is kept.
CREATE TABLE IF NOT EXISTS site_counts (
  day   date NOT NULL,
  event text NOT NULL,   -- one of HIT_EVENTS in lib/visit-options.ts
  path  text NOT NULL,
  n     int  NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, path)
);
