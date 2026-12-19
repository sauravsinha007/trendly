# Trendly online store PRD

Owner: Saurav Sinha. Last updated: 18 December 2026.

## Summary

Trendly will sell its artificial jewellery directly to customers in India through its own website, alongside the existing Trendly Store on Amazon. Version 1 is a customer website, an admin panel and the API behind them. iOS and Android apps follow, built from the same customer codebase.

The home page is designed: [Trendly home page](https://claude.ai/artifact/Bicu46fLxiKVqhwy79hyhJ). The other screens follow its style. The first catalogue is 13 products: seven necklaces, four bangles and bracelets, one pair of earrings and one set.

## Open decisions

These need an answer from the store owner. Requirements that depend on one carry its number, such as (D1).

| No. | Decision | Needed before |
| --- | --- | --- |
| D1 | Offer cash on delivery at launch? | Checkout design |
| D2 | Product names, prices, materials and stock counts | Catalogue loading |
| D3 | Delivery time, delivery charge and free-delivery amount | Checkout build |
| D4 | Return window, and which items cannot be returned | Policy pages |
| D5 | Support WhatsApp number and email | Policy pages |
| D6 | Written permission to use supplier photos on the website | Launch |
| D7 | Courier partner; Shiprocket is proposed | Shipping build |
| D8 | GST registration, tax rates and invoice format, confirmed with a CA | Order build |
| D9 | Domain name | Razorpay application |

## Goals and measures

Version 1 succeeds if customers can buy without help and the owner can run the shop without a developer. No sales targets are set yet; the first 30 days after launch give the baseline.

| Goal | What we measure |
| --- | --- |
| Sell directly, not only through Amazon | Paid website orders per week |
| Make buying easy on a phone | Share of checkouts started that end in a paid order |
| Keep payments reliable | Share of payment attempts that succeed; orders whose payment state needed manual fixing |
| Keep customers satisfied | Return rate, average review rating, support messages per 100 orders |
| Let the owner run the shop alone | Catalogue, price and coupon changes made without developer help |

## Users and scope

Two groups use the product: shoppers on the website and staff in the admin panel.

| User | Needs to |
| --- | --- |
| Shopper (guest) | Find a piece, judge its size and finish, and pay quickly without an account |
| Shopper (signed in) | Reuse addresses, track orders, request returns and write reviews |
| Owner | See sales, control every setting, approve refunds and manage staff |
| Catalogue staff | Add products, photos, prices and stock |
| Order staff | Pack, ship and update orders, and handle returns and feedback |

**In version 1:** customer website, admin panel, API, Razorpay payments, courier shipping, coupons, reviews and feedback. Delivery is within India, prices are in rupees and the language is English.

**Later:** iOS and Android apps, push notifications, automatic stock sync with Amazon, more languages and loyalty points.

**Not planned:** other sellers on the site, international delivery and a physical shop till.

## Customer website requirements

A shopper can go from the home page to a paid order on a phone, with or without an account. “Must” items block launch; “Should” items can follow within weeks.

### Browse and choose

| ID | Requirement | Priority |
| --- | --- | --- |
| C1 | Home page as designed: opening banner, shop by type, collection, emerald feature, worn photos, and delivery and care information | Must |
| C2 | Listing pages for necklaces, bangles and bracelets, earrings, and sets | Must |
| C3 | Filter by type, finish, stone colour and price; sort by newest and price | Must |
| C4 | Search by product name, type and colour, with a helpful empty result | Must |
| C5 | Product page: photo gallery with zoom, worn photo, price, options, size in cm, material, care, stock state | Must |
| C6 | Delivery check by PIN code on the product page (D3, D7) | Should |
| C7 | Related products on the product page | Should |
| C8 | Wishlist, kept on the device for guests and in the account after sign-in | Should |

### Buy

| ID | Requirement | Priority |
| --- | --- | --- |
| C9 | Bag: change quantity, remove items, see delivery charge and total | Must |
| C10 | Apply one coupon per order, with a clear reason when it is refused | Must |
| C11 | Guest checkout with name, mobile number, email and address | Must |
| C12 | Pay by UPI, card, netbanking or wallet through Razorpay | Must |
| C13 | Cash on delivery with a maximum order value (D1) | If approved |
| C14 | Failed payment keeps the bag and offers a retry | Must |
| C15 | Order confirmation on screen and by email | Must |

### After buying

| ID | Requirement | Priority |
| --- | --- | --- |
| C16 | Sign up and sign in with a one-time email code, no password; mobile codes can be added once a customer links a number and an SMS provider is chosen | Must |
| C17 | Order history, status and courier tracking link; guests track by order number and mobile | Must |
| C18 | Cancel before the order is packed; request a return within the return window (D4) | Must |
| C19 | Rate and review a product, only after it is delivered | Should |
| C20 | Contact and feedback form, plus a WhatsApp link (D5) | Must |
| C21 | Pages for shipping, returns and refunds, privacy, terms and contact | Must |

## Admin panel requirements

The owner and staff run the whole shop from one website, with each person seeing only what their role allows.

| ID | Area | Requirement | Priority |
| --- | --- | --- | --- |
| A1 | Sign-in | Admins and staff are registered through a protected API call, not from a screen, with a second check through Cloudflare Access until two-step sign-in is added to our login; an admin can switch an account off | Must |
| A2 | Dashboard | Sales, orders, average order value, top products, low stock and pending returns, by date range | Must |
| A3 | Products | Add, edit, hide and archive products, and delete one that was never sold, with its photos; set options (such as Size and Colour) and their values, and for each variant its SKU, selling price, MRP, wholesale price, Amazon price, Flipkart price, delivery charge and weight; set size, material and care. Customers see only the selling price and MRP; no selling price may be above the MRP | Must |
| A4 | Photos | Upload several photos to Cloudflare R2, reorder them, mark the worn photo and add a description | Must |
| A5 | Bulk import | Add or update products from a CSV file, with errors shown row by row | Should |
| A6 | Stock | Change stock with a reason; set a low-stock level and an Amazon buffer per variant; see and filter what is low or out of stock | Must |
| A7 | Categories | Create, rename, reorder and hide categories and collections; set each category's image | Must |
| A8 | Orders | Search and filter; see items, payment, address and history; move an order to its next status | Must |
| A9 | Shipping | Create a shipment, print the label and save the tracking number (D7) | Must |
| A10 | Invoices | Download the invoice for an order (D8) | Must |
| A11 | Returns and refunds | Approve or reject a return; send a full or part refund through Razorpay | Must |
| A12 | Coupons | Percentage or fixed amount, minimum order, maximum discount, dates, total uses and uses per customer | Must |
| A13 | Customers | View profile and orders; block an account; handle data deletion requests | Must |
| A14 | Feedback | Approve, hide or reply to reviews; assign and close contact messages | Must |
| A15 | Home page | Change the banner, featured set and section order without a developer; brand-wide words and colours stay in the brand config | Should |
| A16 | Settings | Delivery charges, return window, cash on delivery limit, support contacts and policy text; these override the brand config's launch defaults | Must |
| A17 | Staff and log | Give roles; see who changed prices, stock, coupons and refunds, and when | Must |

**Built so far (December 2026):** A1 with email and password on our own login, the staff list and activity log of A17, A3 except changing a product's choices after it is added, A4, A6, and A7 except collections. The second check through Cloudflare Access is set up with hosting.

### Role access

| Area | Owner (user type admin) | Catalogue staff | Order staff |
| --- | --- | --- | --- |
| Dashboard | Full | Stock only | Orders only |
| Products, photos, stock, categories | Edit | Edit | View |
| Orders, shipping, returns | Edit | None | Edit |
| Refunds | Approve | None | Request |
| Coupons and home page | Edit | View | View |
| Customers and feedback | Edit | None | Edit |
| Settings, staff and log | Edit | None | None |

## Orders, payments and stock rules

The API decides every price, total and order state; the website and admin panel only display them.

```mermaid
flowchart LR
  A[Awaiting payment] --> P[Paid]
  A -->|no payment in 15 min| E[Expired]
  P --> K[Packed] --> S[Shipped] --> D[Delivered] --> R[Returned] --> F[Refunded]
  P -->|before packing| C[Cancelled] --> F
```

A cash on delivery order, if approved (D1), skips payment and starts as Confirmed. It is marked paid when the courier hands over the money.

| ID | Rule |
| --- | --- |
| R1 | The API calculates price, discount, delivery and tax from its own data. It ignores any total sent by the browser. |
| R2 | Starting payment holds the stock for 15 minutes. Expiry or failure releases it. |
| R3 | An order becomes Paid only when Razorpay’s signed webhook is verified. The success screen alone never marks it paid. |
| R4 | The same webhook arriving twice changes nothing the second time. |
| R5 | A payment confirmed after the hold expired is accepted if stock remains; otherwise it is refunded and the customer is told. |
| R6 | Each order keeps its own copy of product name, price, tax and address, so later edits do not change old orders. |
| R7 | A refund never exceeds the amount paid and goes back through Razorpay. |
| R8 | Coupon limits are checked again when payment starts, not only when the code is entered. |
| R9 | A scheduled check compares Razorpay payments with orders each day and flags differences. |
| R10 | The website sells only the count in hand, minus pieces held in checkout and the buffer kept for Amazon orders, counted per variant. At zero a priced variant shows “Out of stock”; a product does so when all its variants are. |

Razorpay is the gateway because the shop sells physical goods. Dodo Payments was considered, but its [merchant policy](https://docs.dodopayments.com/miscellaneous/merchant-acceptance) excludes them. Payment code sits in one API module so the gateway can be changed later.

## Technical approach

All code lives in one GitHub monorepo, and only the API touches the database or holds secret keys.

```mermaid
flowchart TB
  W["Customer website<br/>React Native, Expo Router, Vercel"] --> API
  AD["Admin panel<br/>React, Vite, Vercel"] --> API
  M["iOS and Android apps<br/>later release"] -.-> API
  API["API<br/>NestJS on Render, Singapore"] --> DB[("Neon Postgres<br/>shop data and login")]
  API --> IMG["Cloudflare R2<br/>product photos"]
  API <--> RZ["Razorpay<br/>payments, refunds, webhooks"]
  API --> CO["Courier, email and login codes"]
```

### Repository

The monorepo uses pnpm workspaces and Turborepo. Each app deploys on its own when its code changes.

```
trendly/
  apps/
    store/       Expo Router: website now, iOS and Android later
    admin/       React and Vite
    api/         NestJS
  packages/
    database/    Prisma schema and migrations
    shared/      types, validation, price rules
    api-client/  typed API calls for store and admin
    brand/       the one brand config: name, logo, colours, words, feature switches
    theme/       spacing and sizes, with colours and fonts taken from brand
```

### Brand configuration

The code holds no store name, logo, colour or brand wording of its own. All of them live in one file, `packages/brand/src/brand.config.ts`, so the shop can be rebranded, or the same code run for another store, by editing that file and deploying.

| ID | Requirement | Priority |
| --- | --- | --- |
| B1 | One file sets the store name, short code, tagline, description and logo. The logo files sit beside it in `packages/brand/assets`; one command makes the header logo, the stacked logo and the square app and browser icon from a single source image. The logo can be switched off to show the name as text | Must |
| B2 | The same file sets the colours by role (main, text on main, accent, feature, background, surface, text, muted text, borders) and the fonts; apps use only these role names | Must |
| B3 | Home page words, contact details, social links and language come from the same file | Must |
| B4 | Feature switches turn whole features on or off everywhere: wishlist, reviews, coupons, guest checkout, cash on delivery (D1), PIN code check (D3, D7) and WhatsApp chat (D5) | Must |
| B5 | A wrong value, such as a colour that is not a hex code, stops the build with a message naming the field | Must |
| B6 | The website's page title, description, theme colour and app name, and the admin panel's title, come from the same file | Must |

**Brand config or admin settings.** The brand config changes rarely and needs a deploy. Anything the owner changes day to day stays in the admin panel: delivery charges, return window, cash on delivery limit and policy text (A16), and the home page banner and sections (A15). Contact details start in the brand config and move to the admin Settings page once A16 is built; the Settings value then wins.

Prices stay in rupees, stored as whole paise, whatever the brand; currency is not a brand setting.

### Hosting

| Part | Choice | Reason |
| --- | --- | --- |
| Website and admin | Vercel Pro | The free plan [does not allow commercial use](https://vercel.com/docs/limits/fair-use-guidelines) |
| API | Render, paid instance, Singapore | Free services [stop after 15 idle minutes](https://render.com/docs/free) and lose uploaded files |
| Database | Neon, Singapore | Close to the API; separate branches for dev and live data |
| Login | Better Auth library inside our API | Open source, and every account sits in our own tables, so the shop can move to any Postgres database |
| Email | Resend | Sends login codes, order confirmations and delivery updates |
| Product photos | Cloudflare R2 | Keeps files safe across deployments and serves them from Trendly’s own domain |
| Domain and protection | Cloudflare | Filters attacks and bad bots before they reach the website and API |

**Login:** one User table holds admins, staff and customers, told apart by user type. Passwords are stored only hashed, in a separate Account table. Email codes are sent through Resend, which needs a domain verified there. Mobile codes need a separate SMS provider. Sign-in tries and codes are limited per email address.

### Environments

Local, dev and prod share code and nothing else: each has its own database branch, keys and web addresses. `APP_ENV` (`local`, `dev` or `prod`) picks which one a process uses. Dev is set up first; prod is created just before launch.

| Part | Local | Dev | Prod |
| --- | --- | --- | --- |
| Settings | `.env.local` | Render and Vercel (`.env.dev` for commands run from a laptop) | Render and Vercel only, never a file |
| GitHub branch | any feature branch | `develop` | `main` |
| Neon project `trendly` | Branch `local` | Branch `develop` | Branch `production` (default) |
| API | Your machine, port 4000 | `trendly-api-dev` on Render, free instance | `trendly-api` on Render, paid instance |
| Store and admin | Your machine, ports 8081 and 5173 | `trendly-store-dev`, `trendly-admin-dev` on Vercel | `trendly-store`, `trendly-admin` on Vercel |
| Razorpay | Test keys | Test keys | Live keys |
| Data | Sample products, free to break | Sample products, no real customers | Real products, customers and orders |

Changes go to `develop` first and reach `main` through a pull request once they work on dev. Real customer data is never copied to local or dev.

**First technical check:** build one product page in Expo Router and measure its speed and Google preview. If it misses the quality targets below, move the website to Next.js before building more pages. Done in December 2026: Expo Router passes both, provided photos are served resized; see [product-page-check.md](product-page-check.md).

### Main data

| Record | Holds |
| --- | --- |
| Category | Name, image, order, hidden or shown |
| Product | Name, description, category, finish, stone, material, care, photos |
| Option, option value | A choice such as Size or Colour, and its values such as 2.4 and 2.6, or Red and Blue |
| Variant | One combination of option values (Size 2.4 + Colour Red) with its own SKU, selling price, MRP, wholesale, Amazon and Flipkart prices, delivery charge, weight and stock. A product without options has one variant |
| Photo | Belongs to a product, or to one option value such as the Red one. Uploads are kept in R2 in up to three sizes |
| Stock and stock change | Per variant: count in hand, Amazon buffer, held quantity; each change with reason and person |
| Tax class, tax rate | A group of products taxed alike, its HSN code, and its GST rate from a date onwards. Tables only until tax is built (D8) |
| User | One table for admins, staff and customers: contact details, user type (admin, staff or customer), staff role, on or off. Guests get no row; their details stay on the order |
| Account, session, code | How each person signs in (hashed password), where they are signed in, and codes sent by email |
| Address | Saved addresses of a customer |
| Bag, wishlist | Items chosen but not bought |
| Order, order item | Status, totals, address; each item points at a variant and keeps its name, options and price at purchase |
| Payment, refund | Razorpay references, amount, state, webhook history |
| Shipment, return | Courier, tracking number, return reason and state |
| Coupon, coupon use | Rules, dates, limits, who used it and when |
| Review, message | Rating, text, approval state, reply, assigned staff |
| Staff, role, activity log | Access rights and a record of sensitive changes |
| Page content, settings | Home page sections, policies, delivery and return rules |

## Quality requirements

These are proposed launch targets; each is tested before release.

| Area | Target |
| --- | --- |
| Speed | Main content of the home and product pages appears within 2.5 seconds on a mid-range phone on 4G |
| Devices | Works from 360 px wide phones to desktop, on current Chrome, Safari, Edge and Samsung Internet |
| Accessibility | WCAG 2.2 AA: readable contrast, keyboard use, photo descriptions, 44 px touch targets |
| Search engines | Product pages are readable without JavaScript, with titles, descriptions, sitemap and product data |
| Security | HTTPS everywhere, server-side permission checks, limits on login and coupon attempts, secrets only in hosting settings |
| Card data | Entered only in Razorpay’s checkout; never stored or logged by Trendly |
| Privacy | Collect only what an order needs; customers can ask for their data to be deleted. Privacy wording and consent need a legal check against India’s data protection rules |
| Backups | Database can be restored to an earlier point; a restore is rehearsed before launch |
| Monitoring | Alerts for API errors, failed webhooks and payment mismatches |
| Honest content | Real reviews only; material and finish claims match what the supplier can prove |

## Release plan

Version 1 takes about 11 weeks with one or two full-time developers. This is an estimate, to be rechecked once the team and designs are final.

| Work | Weeks |
| --- | --- |
| Catalogue, domain, Razorpay application | 1 |
| Screen designs | 1 to 2 |
| Repository and hosting | 2 |
| Database and API | 3 to 4 |
| Admin panel | 4 to 6 |
| Customer website | 5 to 8 |
| Payments and shipping | 8 to 9 |
| Testing and launch | 10 to 11 |

The admin panel starts before the website so real products can be loaded early.

### Launch checklist

- [ ] Every “Must” requirement works on a real phone
- [ ] Razorpay account is live; a real payment and a real refund both succeed
- [ ] Failed, late and repeated payment messages are tested
- [ ] Two people cannot buy the last piece at the same time
- [ ] A test parcel is booked, labelled, tracked and returned
- [ ] Policy pages, GST details and invoice are approved by the owner
- [ ] Supplier gives written permission for every photo used
- [ ] Database restore is rehearsed
- [ ] A small group of customers orders successfully before the public launch

### Mobile apps

The apps start after the website has run steadily for a month. They reuse the customer code and add push notifications, app store listings and in-app account deletion. Razorpay remains the payment method, because the goods are physical.

## Risks

Photo rights and Razorpay approval are the two risks that can stop the launch, so both start in week 1.

| Risk | Effect | Response |
| --- | --- | --- |
| Photos belong to the supplier | Takedown request or legal claim | Get written permission (D6) or shoot own photos |
| Razorpay approval is slow | Website is ready but cannot take money | Apply in week 1; build in test mode |
| Amazon and website sell the same last piece | Cancelled orders and refunds | Keep a stock buffer per product; automate sync later |
| React Native website is slow or ranks poorly | Fewer visitors and sales | Test one product page first; Next.js is the fallback |
| Refused cash on delivery parcels | Courier cost both ways | Order value limit and mobile check before dispatch (D1) |
| Small photos, mostly 600 × 600 px | Weak zoom on product pages | Ask for originals of 1,500 px or more |
| Only one pair of earrings and one set | Thin category pages | Add products before launch or merge the filters |
