# Lahore catalogue preview

The public catalogue is Lahore-only until another city is intentionally added.
Studio and staff names, services assigned to each studio, and retail listings are
fictional examples. Prices are illustrative PKR amounts, not live quotes. No
booking or checkout is enabled by this catalogue.

Benchmarks checked 16 December 2026:

- [Ideal Saloon Studio, Johar Town](https://idealsaloonstudio.com/booking/): haircut
  and blow-dry PKR 3,500, keratin from PKR 12,000, and bridal packages from
  PKR 24,000 to PKR 50,000 depending on the occasion.
- [TONI&GUY, Johar Town](https://toniandguy.com.pk/salons/menu/johar-town/):
  premium grooming and a PKR 2,000 manicure benchmark.
- [Noir Aesthetics, DHA Lahore](https://thenoiraesthetics.com/pricing/):
  examples of the premium end, including a PKR 6,000 facial and PKR 25,000 keratin.
- [Conatural hair care](https://conaturalintl.com/collections/haircare):
  local retail product category reference, not an affiliation or supplier listing.

A listing has separate city and area fields. The starting price is derived from
its cheapest service. When a treatment and budget are selected together, at least
one matching service must fall within the budget. Keep exact addresses, personal
contact details, and live availability out of sample fixtures.

## Data ownership audit

- **Fixed UI settings:** enabled launch market, budget presets, search shortcuts,
  presentation categories, PKR formatting, and the preview timezone. These are
  app settings, not salon records.
- **Preview fixtures:** studio listings and service menus, specialist names, retail
  samples, testimonials, sample visits, and time slots. Keep these out of live
  database seeds and clearly label them in the UI.
- **API/database later:** published businesses and branches (including actual city
  and neighbourhood), service menus and prices, staff assignments, public reviews,
  customer favorites, completed visits, and live availability. Existing schema
  includes businesses, branches, services, staff, reviews, favorites, and
  appointments. No public marketplace adapter or route is implemented here;
  retail samples are not backed by a marketplace product catalogue.
- **Saved now:** preview-only, with no account sync. The active checkout has
  a separate browser-persistence edit not included in this branch. Book Again
  uses sample completed visits and sends no write.
- **First integration check:** use an isolated local database. Read one published
  branch and its service prices through the API, then save one synthetic favorite.
  Confirm its row in the development database and read it from a fresh signed-in
  browser after restarting the API. A frontend health check alone does not prove
  persistence.
