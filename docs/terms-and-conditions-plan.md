# Terms & Conditions page plan

Status: **planned only** — nothing on the site links to it yet. Final wording
needs operator decisions (below) and review by an Indian lawyer; this document
is a product/content plan, not legal advice.

## Goals

- Plain-English, readable terms that match The Unbound Wolf's voice instead of
  a wall of all-caps legalese.
- Clearly cover accounts, the Free tier, the **Legacy Members** class, future
  paid tiers, trips, partner offers, member content, and privacy.
- Make explicit that Legacy Members are friends recognised for being part of
  the idea from the start — **not shareholders, equity holders, partners, or
  stakeholders** in the club.
- Give members a durable public URL to reference and a versioned acceptance
  point for signups.

## Page and UX plan

- **Route:** `/terms` as a standalone static page (`terms.html` built as a
  second Vite MPA entry, with a Vercel clean URL). It shares the existing
  `src/style.css` look, header, footer, and dark/light theme behaviour.
- **Layout:** narrow legal-reading column (~65–75 characters per line),
  numbered sections with anchor links, an in-page table of contents (collapses
  on mobile), and a fixed header block showing:
  - `Effective date: <date>`
  - `Last updated: <date>`
  - `Version: <YYYY-MM-DD>`
- **Links to the page:**
  - Footer link `Terms` on the homepage and on every future legal page.
  - One line near the Join form submit:
    `By joining, you agree to our Terms & Conditions and Privacy Policy.`
    Open the legal links in a new tab so the modal form is not lost.
  - Google sign-in button gets the same notice once OAuth is added.
- **Companion page:** draft a **Privacy Policy** at `/privacy` alongside it
  and link between the two. If the privacy page is not ready at launch, keep a
  concise "Privacy" section inside Terms and add the separate page before
  collecting more data (for example, before photo uploads or payments).
- **Versioning:** keep one current page with an effective date. When terms
  change materially, update the date/version and notify the mailing list.
  Optionally archive earlier versions as static snapshots later.
- **Acceptance tracking (recommended, after legal review):** record
  `terms_version` and `terms_accepted_at` on the profile/signup metadata when
  someone joins or first signs in with Google. Existing members accept
  updated terms through continued use, with email notice for material changes.

## Draft section outline

### 1. Who we are and what these terms cover
- Operator's legal name/entity, place of business, and contact
  `fenrirswakeig@gmail.com`.
- These terms govern theunboundwolf.com, member accounts, profiles, the Pack
  gallery, trip invites, and future member features. They do not cover
  third-party sites (WhatsApp, Google, partner shops).
- Keep this short and human.

### 2. Eligibility and acceptance
- You must be at least **18 years old** (recommended; confirm with counsel) and
  legally able to enter a contract.
- By browsing, joining, or signing in you accept these terms and the Privacy
  Policy. If you do not agree, do not create an account.
- One account per person; accurate details; keep credentials secure; tell us
  promptly about unauthorised use.

### 3. Membership classes
- **Free membership:** free to join; includes the WhatsApp community invite,
  mailing list and trip invites, future 5% / 10% merchandise coupons, and
  partner offers (Rynox, Axor, Steelbird) as described on the site. Features
  may evolve; no fee is charged today.
- **Legacy Members:** an honorary class for friends who were part of the idea
  from the beginning, contributors to the culture, and the people who need to
  be there for a trip to happen. Key wording to include:
  - Legacy Member status is personal, honorary, and non-transferable.
  - It is **not** a shareholding, equity, profit share, partnership, agency,
    employment, or other stakeholder interest in The Unbound Wolf, and gives
    no ownership, voting, governance, or financial rights unless a separate
    written agreement says otherwise.
  - No purchase or payment can buy Legacy Member status; it is not a tier for
    sale.
  - The operator may add, correct, or withdraw Legacy Member status and its
    profile details, and will remove a profile photo or listing on request.
  - Legacy profiles may show a name, city, bio, and photo in the public Pack
    gallery; the member can ask for changes or removal.
- **Future paid tiers (Sled Dogs, Army Dogs, Track Dogs):** shown as locked /
  "coming soon" ideas only; nothing is on sale and no payment is collected.
  Separate terms, pricing, billing, refunds, and benefit rules will be
  published before any paid tier launches. Descriptions on the site are not
  offers.
- **No ownership from membership:** membership of any class does not make you
  a shareholder, owner, or legal partner of the club.

### 4. Community rules and acceptable use
- Be respectful; no harassment, threats, hate speech, doxxing, or illegal
  content.
- No impersonation, spam, scraping, malware, or attempts to break the site or
  other members' accounts.
- Do not post someone else's photos or personal details without consent.
- Do not share private addresses, phone numbers, or ride locations of others.
- The operator may moderate, hide, or remove content and restrict accounts
  that break these rules; report issues to `fenrirswakeig@gmail.com`.

### 5. Profiles, photos, and member content
- You keep ownership of the text, photos, and avatar you upload.
- You grant The Unbound Wolf a non-exclusive, royalty-free licence to host,
  resize, crop, and display that content on the site and member gallery, only
  as needed to run the community.
- Your profile details appear publicly only when you opt into the gallery;
  Legacy profiles are curated and can be edited or removed on request.
- You confirm you have the right to share any photo you upload (including
  photos of other people).
- Feedback and suggestions are welcome and can be used without obligation.

### 6. Trips, rides, and events
- Trip posts, calendar entries, and invites are **information, not a package
  tour or commercial travel service**.
- Joining a ride is voluntary and at your own risk. You are responsible for a
  valid licence, vehicle documents, insurance, helmet/gear, fitness, permits,
  traffic laws, and your own costs.
- Routes, dates, and availability can change, and no one guarantees safety,
  weather, road conditions, stays, or participation.
- The operator and other members are not liable for loss, damage, injury, or
  delays arising from a ride, to the extent permitted by law.
- For multi-day trips, a separate trip-specific participation/risk form may
  be introduced and will apply alongside these terms.

### 7. Partner offers and merchandise
- Rynox, Axor, Steelbird offers are provided by those partners; their terms,
  stock, eligibility, and prices control. Listing a partner is not a
  guarantee or endorsement.
- Coupons/discounts have no cash value, cannot be combined unless stated, and
  can be withdrawn for misuse.
- Merchandise is not sold on the site today. When it launches, pricing,
  payment, shipping, and returns/refund terms will be published separately.

### 8. Third-party services
- The site uses services such as Supabase (accounts, database, media storage),
  Google (calendar, OAuth sign-in, Drive for photo curation), Vercel (hosting),
  and WhatsApp (community chat). Their own terms and privacy policies apply.
- We are not responsible for third-party outages, changes, or content; links
  to partner or map sites are provided for convenience.

### 9. Intellectual property
- The site's design, text, illustrations, logo, and brand elements belong to
  The Unbound Wolf / the operator. You may use them only for personal,
  non-commercial browsing and sharing links to the site.
- No copying the site to build a competing community, and no use of the name
  or marks that suggests endorsement or partnership.

### 10. Privacy and data
- Summary of what is collected: name, email, password hash (handled by
  Supabase Auth), optional WhatsApp/bike/city/bio/avatar, gallery/mailing
  preferences, and basic technical logs.
- Why: to create and secure accounts, run the gallery, send trip invites and
  club mail if opted in, and process future orders.
- Where: Supabase, Google/Vercel as processors; theme preference stored in
  browser `localStorage`; session cookie/storage for sign-in.
- Mailing-list emails are only sent when opted in; members can opt out or
  update preferences from their account or by email.
- Retention, deletion, and rights (access, correction, withdrawal of consent)
  via `fenrirswakeig@gmail.com`. Link to the full Privacy Policy.
- India-specific compliance notes: DPDP Act 2023 consent and notice
  requirements; IT Act 2000 / IT Rules 2021 grievance contact; confirm exact
  wording with counsel.

### 11. Disclaimers and limitation of liability
- Site and community services are provided "as is" and "as available"; no
  warranty that content is complete, current, or error-free.
- To the maximum extent permitted by law, the operator is not liable for
  indirect, incidental, or consequential losses, or for losses arising from
  trips, partner offers, or third-party services.
- Nothing limits liability that cannot legally be limited (for example
  fraud or applicable consumer rights).

### 12. Indemnity (include only if counsel recommends)
- You are responsible for losses caused by your breach of these terms,
  unlawful content you post, or your violation of another person's rights.

### 13. Suspension and termination
- You may stop using the site, opt out of the gallery/mailing list, or ask for
  account deletion at any time.
- The operator may suspend or remove an account for breaking these terms,
  abuse, or legal risk.
- Sections that by nature survive termination (IP, disclaimers, liability,
  governing law) continue to apply.

### 14. Changes to these terms
- We may update these terms as the community grows; the updated date and
  version appear at the top.
- Material changes will be notified by email/announcement where practical.
  Continued use after the effective date means acceptance.

### 15. Governing law and disputes
- Governed by the laws of **India**; courts at `<city>` have jurisdiction
  (confirm city with the operator).
- Ask members to email `fenrirswakeig@gmail.com` first so disputes can be
  resolved informally before legal action.

### 16. Contact
- Email: `fenrirswakeig@gmail.com`
- Operator/legal name: `<to confirm>`
- Address: `<to confirm>`
- Subject line tip: `Terms`, `Privacy`, or `Account removal`.

## Decisions needed before drafting the final page

1. **Operator identity:** is the site run by you as an individual / sole
   proprietorship, or through a registered entity? Needed for the opening and
   contact sections.
2. **Age limit:** confirm 18+ (recommended) or a different rule.
3. **Jurisdiction city:** Pune or another city for the governing-law clause.
4. **Legacy Members wording:** confirm the recognition-only wording above
   (no equity, no stakeholder rights, non-transferable, removable) matches
   your intent.
5. **Privacy Policy:** approve a separate `/privacy` page and a grievance/
   data-contact name and email.
6. **Trips:** decide whether a separate trip risk/indemnity form is desired
   for multi-day rides (recommended before promoting overnight trips).
7. **Acceptance tracking:** confirm whether to store `terms_version` and
   acceptance time in Supabase.
8. **Legal review:** budget for an Indian lawyer to review the final terms,
   privacy policy, and trip form before launch.

## Implementation steps once approved

1. Finalize the copy with the decisions above and get legal review.
2. Add `terms.html` (and `privacy.html` when ready) with shared header,
   footer, theme toggle, and `src/style.css`; add the Vite multi-page entry and
   build verification.
3. Add footer links to `/terms` and `/privacy`; add the acceptance line and
   links near the Join form submit and future Google sign-in button.
4. Add the acceptance version/timestamp migration if approved.
5. Verify both themes at 1440 / 800 / 390, keyboard focus, contrast, and no
   overflow; run `npm run build` and the migration checks.
6. Publish through the Release workflow once CI/CD secrets/baseline are in
   place.
