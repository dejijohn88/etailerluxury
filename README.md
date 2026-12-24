# Etailer Luxury — Website v1.0

*Luxury Without Borders.*

A static, responsive, SEO-ready site built from the PRD. It runs on Netlify, uses Netlify Forms for every form, and needs no npm packages.

## Structure

```
site/
├── build.js              Builds src/ + content/ into dist/ (Netlify runs this on deploy)
├── netlify.toml          Build settings, redirects, security headers
├── static/               Copied into dist/ as is. static/deals makes deal stories, static/post makes feed carousels (unlisted, noindex)
├── content/              ← Edit these files to change site content without touching code
│   ├── site.json         Domain, emails, Instagram, WhatsApp, GA4 ID, policy date
│   ├── brands.json       Brand directory and product categories (set active:false to hide one)
│   └── faq.json          FAQ questions and answers
├── src/
│   ├── pages/            One file per page (13 pages + 404)
│   └── partials/         Shared layout, header, footer, consent banner, CTA, form fragments
├── assets/
│   ├── css/styles.css    Design system (colours, type, components)
│   ├── js/main.js        Navigation, scroll reveals, form validation and submission, consent-gated GA4
│   ├── fonts/            Self-hosted Cormorant Garamond + Inter (SIL Open Font License)
│   └── img/              Logos (transparent PNGs), favicon, social share image
└── dist/                 Build output (generated; not committed)
```

## Run it locally

```bash
cd site && node build.js
```

```bash
cd site/dist && python3 -m http.server 4173
```

Then open http://localhost:4173. Local form submissions show an error message on purpose: only Netlify can receive them.

## Deploy to Netlify

1. Put this `site/` folder in a GitHub repository. It can be the repository root, or set Netlify's **Base directory** to `site`.
2. In Netlify, choose **Add new site → Import an existing project** and pick the repository. `netlify.toml` already sets `node build.js` as the build command and `dist` as the publish directory.
3. Go to **Site configuration → Forms** and enable form detection, then redeploy. Netlify should detect four forms: `sourcing-request`, `partnership`, `contact` and `newsletter`.
4. Under **Forms → Form notifications**, add an email notification for each form so the team is alerted to new inquiries (PRD FR-010).
5. Under **Domain management**, add your purchased domain and follow Netlify's DNS steps. HTTPS is issued automatically.
6. Set `"domain"` in `content/site.json` to your exact domain. Canonical URLs, the sitemap and Open Graph tags all use it.

Without a GitHub repository, you can also run `netlify deploy --build --prod` with the Netlify CLI, or drag `dist/` into the Netlify dashboard. Drag-and-drop skips the build, so run `node build.js` first.

## Pre-launch checklist

**Content and settings to confirm (`content/site.json`)**
- [x] `domain`: etailerluxury.com
- [ ] `email.*`: customerservice@, concierge@, partnerships@ — confirm the mailboxes are live
- [x] `instagram`: instagram.com/shopetailerluxury
- [x] `whatsapp`: wa.me/14692264603
- [ ] `ga4_id`: add a GA4 Measurement ID to turn on analytics. The cookie banner only appears once this is set.

**Business approvals (required by the PRD)**
- [x] Founder biography and portrait: `src/pages/about.html`, `#founder` section (copy approved, portrait added)
- [ ] FAQ answers: `content/faq.json` (§9: fees, delivery and returns answers need approval)
- [x] Policies: privacy, terms, shipping and returns pages approved; "Draft policy" notice removed.
- [x] Testimonials: 11 client testimonials on the homepage, edited in `content/testimonials.json`

**Imagery**
- [x] Stock photography added (see *Photography* below). Founder portrait added from the supplied `Kessiena Image.jpeg` (`{{photo:founder}}`).
- [ ] Over time, replace stock photos with owned photography (your own unboxings, packaging and deliveries work well)

## Already built in

- All 13 PRD URLs plus a custom 404 page, with clean URLs (`/about`, `/request-sourcing`, …)
- Unique titles and meta descriptions, canonical URLs, Open Graph and Twitter tags, `sitemap.xml`, `robots.txt`, Organization and FAQPage structured data. There are no fabricated ratings.
- Forms with client-side validation, accessible error messages, a honeypot against spam, and attribution capture (page, referrer and UTM parameters, as hidden fields)
- A failed submission never shows a success message: an error appears and the visitor's input is kept (PRD §20)
- The budget currency field becomes required once a budget is chosen. Marketing consent is a separate checkbox from the inquiry.
- GA4 events from §17.1 (`sourcing_cta_click`, `sourcing_form_start`, `sourcing_form_submit`, `partnership_*`, `newsletter_subscribe`, `contact_form_submit`, `instagram_click`, `whatsapp_click`, `email_click`). They carry no personal data, and GA4 loads only after consent.
- WCAG-minded markup: skip link, semantic headings, labelled fields, visible focus styles, keyboard-operable mobile menu (Escape closes it), and support for reduced-motion preferences
- Security headers: HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy
- Brand disclaimer in the footer and on the Brands page, and "request ≠ order" disclosures on the sourcing form

## Photography

All stock photos are free under the [Unsplash License](https://unsplash.com/license) or the [Pexels License](https://www.pexels.com/license/), both of which allow commercial use without payment or attribution. They are credited here anyway. Each photo was checked for visible luxury-brand logos so that no brand relationship is implied (PRD §6.4).

Photos are listed in `content/photos.json` and placed in pages with `{{photo:key}}`. The files are WebP, in two sizes each, in `assets/img/photos/`. To swap a photo, save `<file>-<width>.webp` for each width listed, update the entry (alt text, ratio, credit) and rebuild.

| Key | Used on | Photographer | Source |
|---|---|---|---|
| shopping-friends | Home intro | Vitaly Gariev | https://unsplash.com/photos/NGvxl1Y48rQ |
| personal-shopping | Personal Shopping service | cottonbro studio (Pexels License) | https://www.pexels.com/photo/a-woman-looking-leather-wallets-6649427/ |
| handbag | Global Sourcing service | mostafa mahmoudi | https://unsplash.com/photos/J4DnKxz_3sA |
| heel | Curated Finds service | Jonathan Borba | https://unsplash.com/photos/BI9NjChWn6s |
| gift-box | Procurement & Delivery service | Annie Spratt | https://unsplash.com/photos/rR59irzeUl0 |
| department-store | Home partnerships band | Johann Ströhfeldt | https://unsplash.com/photos/nCnfUTfxlWA |
| about-story | About: Our Story (bag recoloured white with Etailer Luxury logo; cord removed; kraft and corded versions in `../alternates/`) | Aninge Fetzer | https://unsplash.com/photos/SdzYWE7_ujo |
| paris-building | Partnerships: commercial model | Louis Paulin | https://unsplash.com/photos/L03My8WJcN0 |

## Phase 3: integrations not yet connected

These need accounts or credentials that only the business can provide:

| PRD item | Recommended route |
|---|---|
| CRM (FR-008), HubSpot pipelines §12 | Netlify's outgoing webhook, or a `submission-created` Netlify Function that posts to the HubSpot Forms API. Keep the API key in Netlify environment variables, never in client code. |
| Acknowledgment emails to customers (FR-009, §13) | HubSpot workflows triggered by the CRM submission, or a Netlify Function with an email provider such as Postmark or Resend |
| Newsletter campaigns (FR-021) | HubSpot Marketing or Klaviyo, fed from the `newsletter` form |
| CMS for non-technical editors (FR-003) | Content already lives in `content/*.json` and `src/pages`. Decap CMS or TinaCMS can be layered on top for a visual editor. |
| Search Console | Verify the domain, then submit `/sitemap.xml` |
