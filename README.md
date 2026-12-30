# Prostyle Sports Wear

The Prostyle website and staff app.

- **Public site:** home page, products, design catalogue, size guide, cricket tournaments (with online registration), about, privacy policy and the wholesale enquiry form.
- **Staff app** (sign-in required): bills and invoices, customers, payments, enquiries, reports, tournaments and the player auction.
- **Auction links** (no sign-in, off until switched on in the auction page): `/players/<id>` for owners to study the players beforehand, `/live/<id>` for anyone to follow the auction, `/live/<id>/overlay` as see-through graphics for a YouTube live stream (an OBS browser source), and `/bid/<key>` for each team owner to bid from their phone.

Built with Next.js and PostgreSQL.

## Setup

1. Install Node.js 20+ and PostgreSQL, then run `npm install`.
2. Create `.env.local` in this folder:

   ```
   DATABASE_URL=postgres://user:password@localhost:5432/prostyle
   AUTH_SECRET=<long random string, signs staff sign-ins and customers' bill links; changing it breaks links already sent>
   SITE_URL=https://<your domain>        # public address, for Google, share previews and the bill links sent to customers

   # Optional: GSTIN lookup in the customer forms (Cashfree Secure ID)
   CASHFREE_CLIENT_ID=...
   CASHFREE_CLIENT_SECRET=...
   CASHFREE_ENV=production               # anything else uses the Cashfree sandbox
   ```

3. Create or update the database tables: `npm run db:setup`. It is safe to run again after every update.
4. Add a staff user: `npm run staff -- add <username>`. Run `npm run staff` to see the other commands.

## Auction demo

`npm run demo:auction` adds a hidden sample tournament with 100 made-up players and 8 teams. Run it again to start over, add `-- fresh` to begin with nobody sold, or `-- remove` to delete it.

## Running

- **Development:** `npm run dev`, then open http://localhost:3000.
- **Live:** `npm run build`, then `npm run start`. Run the build again after changing code or `SITE_URL`.

## Editing content

| What | Where |
|---|---|
| Phone numbers, email, factory address, WhatsApp number, Instagram and Facebook links | `lib/contact.ts` |
| Products, fabrics and product photos | `lib/catalog.ts`; photos go in `public/products/` |
| Design catalogue images | `public/designs/` and `lib/designs.ts` |
| "Recently delivered" photos on the home page | In the staff app: **Designs**. Shows once there are at least 5. Designer logins (made there) can add photos, which show once staff approve them |
| Home page text, FAQ and the "10,000+ delivered" figure | `app/page.tsx` |
| Header and footer links | `app/components/Header.tsx` and `app/components/Footer.tsx` |
