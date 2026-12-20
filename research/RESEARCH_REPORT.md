# PartRescue Deep Research & Upgrade Report

**Date:** `2026-12-20`  
**Repo:** `https://github.com/Dhruvplaz-web/LineUp`  
**Baseline commit:** `46933e0` (`main`) → **Upgrade branch:** `research-upgrades` (`e8da50f`)  
**Evidence labels:** `VERIFIED` (opened/cloned primary source or queried official API directly), `SECONDARY` (search summary / article / review site), `INFERRED` (reasoning from observed evidence).

---

## 1. Executive Summary

We audited **105 distinct public sources** across **all 9 categories (A–I)** — including **25 live commercial platforms**, **30 GitHub repositories** (14 Junction 2027 / spare-parts repos shallow-cloned locally for static analysis), **16 open-source npm/Python building blocks**, community threads, **7 academic/industry reports**, OEM bearing standards (`SKF`, `NSK`, `NTN`, `Timken`, `NBC`), Indian B2B marketplace post-mortems (`Tolexo`, `Shotang`, `Power2SME`), UX research, and hackathon records.

**Core strategic finding:** Junction 2027 Problem 2 ("The Missing Spare Part" in MIDC Hingna) has produced a surprisingly strong cluster of prototypes — almost all unlicensed and several built around LLM-first matching or heavy Python ML stacks. PartRescue's **deterministic matcher + atomic first-accept-wins SQLite transaction + strict phone privacy** is already stronger than most peers on reliability and honesty. The biggest gaps we uncovered were **real-world Indian factory-floor workflow details**:
1. Cross-brand bearing seal suffixes (`FAG 2RSR/2ZR`, `NSK DDU/DU/VV`, `NTN LLU/LU/LLB`, `Timken PP`), Devanagari digits, and Marathi/Hindi shop-floor words.
2. Freshness honesty (`GREEN`/`AMBER`/`RED` traffic-light badges instead of implying stale rows are "in stock") and transparent deterministic **Score math**.
3. **MIHAN SEZ gate-exit warnings** for DTA transfers into Hingna, plus a visible **4-step escalation ladder**.
4. **Dispatch terms** (`Emergency Loan / 48-hr replacement`, `Direct Sale`, `Mutual-Aid Swap`), a printable **Official Gate-Pass (`GP-XXXXX`)**, and zero-API **WhatsApp handoff (`wa.me`)**.
5. **WhatsApp/Excel messy paste-text preview import**, **Admin unmet-demand stocking signals**, **decline-all → `expired` integration tests**, and a lightweight **Web App Manifest**.

We implemented all **8 high-impact upgrades** on branch `research-upgrades` with **zero new npm dependencies**, **zero code copied from unlicensed/AGPL repos**, **23/23 passing Vitest tests** (up from 19), and clean server + client production builds.

---

## 2. Method & Coverage

| Type | Category | Count in `sources.csv` | Verification Level |
|---|---|---:|---|
| **A** | Live products & startups | **25** | `SECONDARY` (official marketing + review summaries) |
| **B** | GitHub & code hosts | **30** | `VERIFIED` (GitHub REST API + 14 local shallow clones for static read) |
| **C** | Open-source building blocks | **16** | `VERIFIED` (npm registry + GitHub API versions/licenses/sizes) |
| **D** | Reddit, forums & HN communities | **7** | `SECONDARY` (search index summaries) |
| **E** | Academic & technical literature | **7** | `VERIFIED` (`arXiv` API for 6 papers) + `SECONDARY` (Siemens Senseye) |
| **F** | Gov, industry & OEM bearing standards | **9** | `SECONDARY` (official docs via search) |
| **G** | Post-mortems & failures | **4** | `SECONDARY` (VCCircle, Business Standard, FailForward, Inc42) |
| **H** | Design & UX references | **3** | `SECONDARY` (UX4G, Screenroot, Dev.to) |
| **I** | Buried / recent / hackathons / review sites | **4** | `SECONDARY` (Polyground, G2, Capterra) + `VERIFIED` link |
| **Total** | **All 9 types covered** | **105** | Exceeds targets (`>=80` total, `>=15` A, `>=25` B, `>=6` types) |

**What was NOT covered (time-box & access limits):**
- **Wayback Machine deep snapshots** of `tolexo.com` (did not open raw archived HTML snapshots).
- **Direct browser interaction / screenshots** of commercial apps behind logins (`Partium Cockpit`, `Kheoos Market`, `EquipNet TRAC`).
- **GitHub search rate limit (`403`)** hit briefly after 4 searches; pivoted cleanly to shallow-cloning known repos and npm/arXiv APIs.
- **Unreachable / 404 repo:** `Aryan-Lade/PARTLYNX` (`S050`) returned HTTP `404` on `2026-12-20` (deleted, renamed, or private).
- **Exact HN thread IDs:** Noted explicitly where a generic index URL (`S077`) was logged rather than guessing an ID.
- **Prompt-injection hygiene:** Competitor repos contained `AGENTS.md`, `CLAUDE.md`, `.opencode/agents/`, and `.claude/` files. All were treated strictly as inert data; none were followed or executed.

---

## 3. Landscape Map (Selected Live Products & Key Repos)

| Name | Type | What it does | Strength | Weakness | Rel. |
|---|---|---|---|---|---|
| **Partium** (`S001`) | A | AI parts ID + MRO master data cockpit | Multimodal photo/nameplate ID + dedup | Enterprise SaaS pricing; no local estate rescue ping | 5 |
| **Kheoos** (`S003`) | A | Circular MRO surplus pool & market | Turns dormant stock into cash; cleans master data | European enterprise focus; slow for 30-min line-down | 5 |
| **EquipNet** (`S002`) | A | Global surplus machinery & TRAC | Internal redeployment before auction | Heavy equipment focus, not ₹500 bearings | 4 |
| **SPARETECH** (`S014`) | A | MRO master data + obsolescence | ERP-grade dedup & OEM replacement alerts | Heavy SAP integration; wrong fit for Hingna MSMEs | 5 |
| **IndiaMART** (`S008`) | A | Horizontal B2B directory | Massive reach; TrustSEAL; free for buyers | Spam/cold leads; no live local stock freshness | 5 |
| **Moglix** (`S009`) | A | Enterprise MRO procurement | Deep catalog + warehouses + ERP | Not peer-to-peer emergency surplus | 5 |
| **IndustryBuying** (`S010`) | A | SME industrial e-commerce | GST invoicing, bulk tiers, branded parts | Days-long shipping vs 30-min nearby rescue | 4 |
| **OfBusiness** (`S012`) | A | Raw materials + NBFC credit | Credit moat via Oxyzo | Focused on steel/polymers, not urgent MRO spares | 4 |
| **PartsTech** (`S015`) | A | Multi-supplier lookup (auto/mech) | Single search across suppliers; live stock/price | Automotive/North America; $45–$85/mo tiers | 4 |
| **Vashi Integrated** (`S016`) | A | Indian MRO distributor | 150k+ SKUs (SKF/ABB/Siemens), V-Serve | Single-vendor warehouse, not cluster pool | 4 |
| **cosWorks MMS** (`S025`) | A | WhatsApp-first MSME maintenance | Vernacular/WhatsApp UX workers actually use | Internal CMMS, not cross-factory rescue | 5 |
| **Himanshu-joshi986/purza** (`S026`) | B | Junction 2027 P2 (Next.js+TS) | Purchase-record `P(has)`, SEZ warning, lend-and-replace, score math | Unlicensed (`NONE`); heavy simulated WhatsApp UI | 5 |
| **sheessheikh20/partpulse** (`S027`) | B | Junction 2027 P2 (React+FastAPI) | 5 recovery paths, private vault, paste import, gate-pass | Unlicensed (`NONE`); auth adds demo friction | 5 |
| **PranjalLanjewar/Junction2027** (`S028`) | B | Council architecture memo | Brilliant staleness badges (`G/A/R`), 2-tier 3+5 fanout | Docs only — no running code | 5 |
| **xsid-69/NagpurMetroHackathon-Project** (`S031`) | B | SparePulse (Next.js+FastAPI) | Official PDF Gate-Pass (`GP-XXXXX`), Groq+regex fallback | Unlicensed (`NONE`); single-holder SOS (no top-3 fanout) | 5 |
| **shaanshuklaoriginal/purjalink** (`S037`) | B | Django industrial marketplace | Hindi/Hinglish synonyms, unmet-demand dealer report | Unlicensed (`NONE`); heavier multi-page Django app | 5 |
| **piyush0213/purza** (`S033`) | B | Minimal JS rescue app | Clean core/engine split, `wa.me` handoff, honest limits | Unlicensed (`NONE`); shallow catalog | 4 |
| **udbhav-metla/PartPulse** (`S034`) | B | 3D Hingna-Wadi demo | Incredible visual storytelling & plain-text UX | Unlicensed (`NONE`); 3D scene obscures real map utility | 4 |
| **Vedika31-ux/PARTBRIDGE** (`S038`) | B | React+Express+Socket.IO | Real-time reservation + `vite-plugin-pwa` | Unlicensed (`NONE`); MongoDB fallback complexity | 4 |
| **Kusholkoner/Purzaping** (`S040`) | B | Auto/spare hyperlocal app | 5→10 km expansion, Meta WA + `wa.me` fallback, pickup QR | Unlicensed (`NONE`); car-parts focus | 4 |
| **InvenTree** (`S043`) | B | Open-source inventory (Python) | `MIT` license, 8.2k stars, mature part/location model | Heavy Python/Django stack | 4 |
| **Atlas CMMS** (`S042`) | B | Self-hosted CMMS (TS) | 900 stars, modern UI | `AGPL-3.0` — cannot reuse code | 3 |

---

## 4. Success & Failure Case Studies

1. **Tolexo (`S095`, `S096`) — Why pure transactional B2B retail failed in India:**
   - *Facts (`SECONDARY` via VCCircle / Business Standard):* Launched by IndiaMART (2014); FY16 net loss ballooned to **₹72.9 Cr on ₹4.69 Cr net sales**. IndiaMART shut down the B2B retail wing in March 2017 with 50–85% staff cuts, citing unviable unit economics and demonetization collapsing COD cash flows.
   - *Lesson for PartRescue:* Never force asset-light transactional checkout/escrow/logistics onto a cash-and-trust MSME cluster too early. Start as an **introducer + dispatch-slip layer** letting parties settle offline (loan/return, direct sale, or swap).
2. **Shotang (`S097`) — Asset-light marketplace trap:**
   - *Facts (`SECONDARY` via FailForward / VCCircle):* Shut down ~2018; pure matching without credit, quality guarantees, or fulfillment control got squeezed by legacy distributors and deep-pocketed giants.
   - *Lesson for PartRescue:* Keep a tight single-estate wedge (MIDC Hingna) where proximity beats national shipping and **own the urgent workflow** (top-3 ping, Gate-Pass, freshness confirmation), not just a static directory.
3. **Power2SME (`S098`) & OfBusiness (`S012`) — Working-capital pivot:**
   - *Facts (`SECONDARY` via Inc42):* Pure buying clubs had razor-thin margins; survival came from embedded credit/fintech and workflow lock-in.
   - *Lesson (`INFERRED`):* For PartRescue's **lend-and-replace** future, replacing borrowed safety stock via a local dealer avoids forcing factories to sell spares permanently or lose buffer stock.
4. **IndiaMART (`S008`) vs. McMaster-Carr (`S018`) — Two winning moats:**
   - IndiaMART stays capital-efficient by monetizing *discovery* and letting offline credit work; McMaster-Carr wins on *exact deterministic specifications + instant dispatch*. PartRescue blends both: deterministic specs + fast hyper-local handoff.

---

## 5. Voice of the User (Paraphrased & Grouped)

- **Line-down panic & sourcing hacks (`S072`, `S073` — `SECONDARY`):** Maintenance techs report raiding plant "boneyards"/retired machines, buying obsolete PLCs off eBay to beat 20-week OEM lead times, or paying local machine shops to rush-fabricate parts. Multi-quote procurement rules during an active line-down cause intense frustration and burnout.
- **Hidden/stale data & WhatsApp reality (`S025`, `S074`, `S075` — `SECONDARY`):** MSMEs routinely abandon rigid ERP/EAM software and run shop floors over WhatsApp voice notes, paper registers, and messy Excel exports. Static "in stock" labels destroy trust the first time a caller gets told *"sorry, sold last month."*
- **Cold-start & disintermediation (`S074`, `S075` — `SECONDARY`):** B2B founders emphasize starting with *one category in one industrial cluster*, seeding supply manually, showing compliance signals (GSTIN/verified badges), and embedding workflow value (gate-pass, replacement tracking) so buyers/sellers stay in the loop after finding each other once.
- **Low-literacy & vernacular shop-floor UX (`S100`, `S099` — `SECONDARY`):** Dense English forms fail operators on budget Android devices. Research emphasizes literal icons, voice dictation, single-task flows, and obvious human backup paths.
- **Contradiction flagged:** Several commercial sites and hackathon READMEs claim "AI photo ID solves spare parts instantly," whereas empirical Tesseract.js/OCR reports (`S060`) highlight glare, stamped/dot-peened fonts, `0`/`O` and `1`/`I` confusion, and zero dictionary context on alphanumeric part numbers. *Our stance:* Keep deterministic matching as the authority; treat OCR/AI strictly as an assistive input or explanation layer.

---

## 6. Technique Library (Patterns Extracted & Applied)

1. **Multi-stage deterministic matching before soft/AI fallback** (`S079`, `S081`, `S085`, `S086`–`S090`): Recent arXiv work warns that LLM incremental entity resolution degrades via profile accretion (`S081`), and `SQLite is Enough` (`S079`) proves hybrid lexical search works cleanly inside SQLite without vector infra. *Used:* Expanded ISO/brand bearing suffixes (`FAG`, `NSK`, `NTN`, `Timken`), Devanagari digits, Indic terms, and ISO 5753-1 `C3` seizure warning.
2. **Staleness as a first-class UI signal** (`S028`): Never say unqualified "in stock." Derive `GREEN` (`< 7 d` manual), `AMBER` (`7–30 d` or CSV/photo import), `RED` (`> 30 d`). *Used in `ResultsPage.tsx`.*
3. **Explainable ranking ("Score math")** (`S026`): Expose exact numeric breakdown alongside human-readable reasons so engineers trust deterministic ordering. *Used in `searchService.ts` + `ResultsPage.tsx`.*
4. **SEZ gate-exit friction flag** (`S026`): Moving spares out of MIHAN-SEZ to Hingna DTA involves customs/gate delays not reflected in raw Haversine distance. *Used in `searchService.ts` + `ResultsPage.tsx`.*
5. **Urgent broadcast ping & first-accept-wins** (`S101`): Parallel top-3 fan-out, atomic DB lock (`SQLite transaction`), instant `409` on losing accept, clear transition to `accepted` / `no_response` / `expired`. *Already had atomic tx; now verified by integration tests (`requests.test.ts`).*
6. **Digital Gate-Pass + dispatch terms + `wa.me` handoff** (`S027`, `S031`, `S033`): Indian security gates block material exit without a pass slip. *Used:* Atomic `GP-XXXXX` generation, 3 dispatch terms, `@media print` Gate-Pass modal, and zero-API WhatsApp link.
7. **Messy text paste import** (`S027`, `S031`): Factory storekeepers often copy lines straight from WhatsApp/Excel without saving a `.csv`. *Used in `HolderPage.tsx`.*
8. **Unmet-demand dealer feedback loop** (`S037`): Turn expired/unmatched requests into a stocking signal for Hingna pilot dealers. *Used in `admin.ts` + `AdminPage.tsx`.*

---

## 7. White-Space Opportunities (Ranked)

1. **Tally XML / GST Invoice Purchase-History Inference (`P(has)`)** — Almost nobody combines *zero-entry* Tally exports with decay-based stock estimation inside a real backend. (Credit concept: `S026`; see backlog.)
2. **True "Lend-and-Replace" Local Dealer Backstop** — Automatically routing a replacement PO to a champion Hingna dealer so donor factories never lose buffer stock.
3. **Vernacular Voice + Photo-Verified Handover (Without Bloat)** — Pairing Hindi/Marathi UI + `en-IN`/`hi-IN`/`mr-IN` Web Speech input with mandatory holder shelf-photo confirmation before dispatch.
4. **ONDC `LOG10/11` & Cluster Interoperability** — Connecting Hingna → Butibori → MIHAN → Kalmeshwar via open Beckn logistics adapters instead of custom courier integrations.
5. **Cooperative Threshold Pooling Analytics** — Applying lateral-transshipment research (`S082`, `S083`) to tell AID Nagpur which critical spares (`6205-2RS`, `SOL-5-2-24V`) have cluster-wide single-source exposure.

---

## 8. Fit Test Table (vs. PartRescue Baseline `46933e0`)

| Candidate Idea | Status | Effort | Demo Impact | Risk | Licence |
|---|---|---|---|---|---|
| FAG/NSK/NTN/Timken suffixes + Devanagari + Indic terms + `C3` warning | **IMPLEMENTED** (`ca9f5ee`) | 20 min | High | Low | Clean (domain rules) |
| Freshness traffic-light (`G/A/R`) + Score math drawer | **IMPLEMENTED** (`a24d4c9`) | 25 min | High | Low | Clean |
| MIHAN SEZ gate-exit warning + 4-step escalation ladder | **IMPLEMENTED** (`2903602`) | 20 min | High | Low | Clean |
| Dispatch terms + printable Gate-Pass (`GP-XXXXX`) + `wa.me` handoff | **IMPLEMENTED** (`e0cb8c7`) | 45 min | Very High | Low | Clean |
| Messy WhatsApp/Excel paste-text preview import | **IMPLEMENTED** (`f5ce9c3`) | 20 min | High | Low | Clean |
| Request lifecycle tests (incl. decline-all → `expired`) + retry link | **IMPLEMENTED** (`1d86a16`) | 25 min | High | Low | Clean |
| Admin unmet-demand dealer stocking signal | **IMPLEMENTED** (`6fdaf24`) | 20 min | Med-High | Low | Clean |
| Lightweight `manifest.webmanifest` + icon + theme-color | **IMPLEMENTED** (`e8da50f`) | 10 min | Med | Low | Clean |
| Atomic top-3 fan-out, phone masking, `swapSafety`, CSV preview/commit, 6 KPIs | **ALREADY HAVE** | — | — | — | Clean |
| Two-tier expanding wave (`3 → 5` holders) | **BACKLOG** | 45–60 min | High | Low | Clean |
| Tally XML / GST invoice `P(has)` inference | **BACKLOG** | 2–3 hrs | Very High | Med | Clean |
| Full Hindi/Marathi UI (`i18next`) | **BACKLOG** | 1.5–2 hrs | High | Low | `MIT` |
| Tesseract.js nameplate OCR | **SKIP** | 2+ hrs | Low (demo brittle) | High | `Apache-2.0` |
| Copying any Junction 2027 repo code or `AGPL` CMMS | **SKIP** | — | — | Legal | `NONE`/`AGPL-3.0` |

---

## 9. What We Implemented (Branch `research-upgrades`)

| Commit | Summary | Before → After |
|---|---|---|
| `ca9f5ee` | Cross-brand bearing suffixes, Devanagari digits, Indic terms, ISO 5753-1 `C3` warning | `FAG 6205-2RSR`, `NSK 6205DDU`, `६२०५ 2rs बेयरिंग`, `पट्टा A ४२` previously fell back to raw text → now resolve deterministically; `C3` warning cites seizure risk. |
| `a24d4c9` | Freshness traffic-light badge + deterministic Score math drawer | Stock showed plain timestamp and opaque score → now displays `green`/`amber`/`red` dot (flagging unverified imports & `>30d` stale stock) + expandable weight/score breakdown. |
| `2903602` | MIHAN SEZ gate-exit warning + 4-step escalation ladder | MIHAN holders looked identical to Hingna DTA → now flagged `SEZ gate exit` when requester is outside MIHAN + 4-rung escalation summary above results. |
| `e0cb8c7` | Dispatch terms, printable Gate-Pass modal (`GP-XXXXX`), WhatsApp handoff | Acceptance only revealed phone → now records `loan_48h`/`direct_sale`/`mutual_swap` + `GP-XXXXX` in SQLite, opens printable A4 clearance modal (`Escape` closes), and adds `wa.me` + Copy buttons. |
| `f5ce9c3` | Messy WhatsApp/Excel paste-text preview import | File upload only → holders can now paste raw lines (even headerless) straight into preview-then-commit. |
| `1d86a16` | Lifecycle integration tests + expired "Search again" action | Only matcher unit tests existed (19) → added isolated SQLite HTTP tests verifying phone masking, 3-distinct fan-out, atomic winner/409 race, `GP-XXXXX`, and decline-all → `expired` (**23/23 passing**). |
| `6fdaf24` | Admin unmet-demand stocking signal | Cluster risk only showed matched parts → now also surfaces `expired` and unmatched requests so dealers see stocking gaps. |
| `e8da50f` | Web App Manifest + SVG icon + theme color | No install metadata → zero-dependency `manifest.webmanifest` & `#111111` industrial icon. |

---

## 10. What We Deliberately Skipped & Why

- **Tesseract.js nameplate OCR (`S060`):** Unreliable on oily/reflective stamped metal plates (`0`/`O`, `1`/`I`), adds `>1.3 MB` unpacked + traineddata downloads, breaking offline-first demo reliability.
- **Replacing SQLite / Express / deterministic matcher:** arXiv `2608.24060v1` (`S079`) validates staying on SQLite; replacing it with Postgres/MongoDB/vector DB adds zero Hingna pilot value.
- **Adding `xlsx@0.18.5` (`S067`):** Frozen on npm since March 2022 (`7.3 MB`); CSV upload + paste-text handles Excel exports cleanly.
- **Real WhatsApp Cloud API / Cashfree / OTP auth:** Out of scope for hard demo constraints ("No real auth/payments/escrow/WhatsApp"); `wa.me` deep link gives realistic zero-API handoff.
- **All `AGPL-3.0` CMMS code and unlicensed (`NONE`) Junction 2027 repo code:** Strictly ideas only; zero code reused.

---

## 11. Risks, Unknowns & `INFERRED` Claims

- **Live market pricing / adoption claims (`INFERRED`):** No public verified post-pilot metrics exist for *any* Junction 2027 Problem 2 app (all are hackathon demos as of Dec 2026). All rupee savings and ETAs in PartRescue remain clearly labeled simulated estimates.
- **Visual/browser behavior not yet checked in Chrome:** OpenStreetMap tile availability, Gate-Pass `@media print` rendering, 375 px layout overflow, and Web Speech API mic behavior still require live browser UAT.
- **Bundle size & npm audit:** Client main bundle is `522.60 kB` minified (`154.04 kB` gzipped) due to bundled Leaflet; `npm install` reported 4 audit advisories (not modified in this branch).
- **Schema migration safety:** `db.ts` safely adds `dispatch_terms` and `gate_pass_id` via `PRAGMA table_info(requests)` + `ALTER TABLE` on startup; existing DB files will upgrade seamlessly without losing rows.
- **`PARTLYNX` (`S050`) 404:** Could not inspect; do not assume its features.

---

## 12. Full Source List

All **105 sources** (id, type A–I, title, URL, access date, last-updated date, licence, relevance 1–5, evidence notes) are recorded in [sources.csv](./sources.csv). Third-party licence decisions are in [LICENCE_LEDGER.md](./LICENCE_LEDGER.md).


---

## v2 International Addendum (`2026-12-20`, Branch `solo/research-v2-upgrades`)

### Executive Summary — What Changed Since v1
- Expanded from **105** to **169 unique public sources (`S001`–`S169`, zero duplicate URLs)** across **all 9 types (A–I)** and **13+ countries/regions outside India** (US, Canada, UK, Germany, France, Netherlands, Portugal, Spain, Japan, China, Indonesia, Turkey, Singapore, Estonia, Latin America).
- Discovered **three category-defining international benchmarks**:
  1. **KAMAMESHI (`S123`, Japan — Nippon Steel spinout):** Closest global commercial twin to PartRescue (QR stock tracking + cross-factory sharing of obsolete/long-lead spares + procurement risk heatmap).
  2. **SparePartsNow (`S114`, Germany):** Dedicated B2B exchange for surplus/used/refurbished industrial automation & MRO spares.
  3. **Schaeffler Medias Interchange (`S133`, Germany):** Industry-standard **Green / Yellow / Red traffic-light fitment UI** (`Green` = drop-in interchangeable, `Yellow` = conditional, `Red` = incompatible).
- Discovered **international failure evidence** (`Yard Club`, `S166`, US — Caterpillar-acquired P2P heavy-equipment sharing wound down) reinforcing Tolexo/Shotang lessons on asset-risk, trust, and disintermediation.
- **Deadline contradiction flagged (`S102`, `S170`):** Official site vs. Polyground wording — Polyground shows **Registration deadline: 19 Dec 2026** and **Round 1 Online Build: 11–20 Dec 2026**. Plan for the earlier cutoff risk (**tonight, 20 Dec 2026**).

### International Coverage Breakdown (New in v2: `S106`–`S169`)
- **Total sources:** `169` (`+64` new) — **Type A:** `64` (`+39`), **B:** `36` (`+6`), **C:** `23` (`+7`), **D:** `8` (`+1`), **E:** `10` (`+3`), **F:** `13` (`+4`), **G:** `5` (`+1`), **H:** `5` (`+2`), **I:** `5` (`+1`).
- **Countries/regions covered outside India:** US, CA, UK, DE, FR, NL, PT, ES, JP, CN, ID, TR, SG, EE, MX/BR (LatAm).

### v2 Landscape Additions (Selected)
| Name | Country | What it does | Reusable Lesson | Rel. |
|---|---|---|---|---|
| **KAMAMESHI** (`S123`) | JP | Cross-factory spare-part sharing (Nippon Steel spinout) | QR stock + obsolete-part pooling + risk heatmap | 5 |
| **SparePartsNow** (`S114`) | DE | Surplus/refurbished automation MRO exchange | Dedicated industrial surplus UX & trust badges | 5 |
| **Schaeffler Medias** (`S133`) | DE | Bearing cross-reference interchange tool | **Green / Yellow / Red traffic-light fitment** | 5 |
| **MonotaRO** (`S122`) | JP | Digital MRO e-commerce leader | Clean technical catalog + workshop speed | 5 |
| **Mercateo / Unite** (`S112`) | DE | Indirect MRO procurement network | Aggregated multi-supplier catalogs | 4 |
| **1688** (`S124`) | CN | Domestic factory-direct MRO wholesale | Bulk cost benchmark; high agent friction | 4 |
| **PartsBase** (`S132`) | US | Urgent AOG aviation parts locator | Proves urgent high-stakes RFQ networks win | 4 |
| **Octopart / Findchips** (`S129`, `S130`) | US | Live multi-distributor stock meta-search | Real-time quantity + lifecycle status | 4 |
| **TecDoc / Autodoc** (`S134`, `S135`) | DE | Strict OE-to-aftermarket fitment linking | "Will this fit?" prevents costly returns | 4 |
| **Grab / Bolt / AAA** (`S143`, `S144`) | SG/EE/US | Dispatch batching, fairness, safety tiers | Escalation & anti-starvation rules | 4 |
| **Yard Club** (`S166`) | US | Failed P2P heavy equipment sharing | Avoid high-risk P2P ownership traps | 4 |
| **ISO 15 / ISO 5753-1** (`S162`, `S163`) | Intl | Bearing dimensions & radial clearances | Ground truth for deterministic swap-safety | 5 |
| **WCAG 2.2 / Material 3** (`S167`, `S168`) | Intl | `44px`–`48dp` touch target standards | Gloved/stressed maintenance phone ergonomics | 5 |

### v2 Fit-Test Scoring Table (`(Impact + Value) - (Effort + Risk)`)
| Upgrade | Status | Impact | Value | Effort | Risk | Score |
|---|---|---:|---:|---:|---:|---:|
| **Schaeffler traffic-light fitment (`G/A/R`)** | **IMPLEMENT v2** | 5 | 5 | 1 | 1 | **+8** |
| **Two-tier expanding wave (`3 → +5`)** | **IMPLEMENT v2** | 5 | 5 | 2 | 1 | **+7** |
| **Stock confirmation nudge banner + filter (`HolderPage`)** | **IMPLEMENT v2** | 4 | 5 | 1 | 1 | **+7** |
| **Pickup handover code (`PK-XXXX`) + QR on Gate-Pass** | **IMPLEMENT v2** | 5 | 4 | 2 | 1 | **+6** |
| **WCAG 2.2 / M3 `44px` touch-target pass** | **IMPLEMENT v2** | 3 | 5 | 1 | 1 | **+6** |
| **90-sec demo scenario lock test + honest-label audit** | **IMPLEMENT v2** | 5 | 4 | 1 | 1 | **+7** |
| Tally XML / OCR / vector DB / real payments | **SKIP (backlog)** | — | — | High | High | — |

### Contradictions Found in v2
1. **Junction 2027 deadline phrasing:** Polyground lists registration closing `19 Dec 2026` and Round 1 Online Build `11–20 Dec 2026` (exact hour unconfirmed vs user note of `19 Dec 5 PM` vs `20 Dec 11 PM`).
2. **Consumer sharing vs. industrial reality:** Pitch decks cite Airbnb/Fat Llama (`S136`) as analogies, but Yard Club (`S166`) and Tolexo (`S095`) show industrial downtime stakes and credit cycles break naive P2P models.
3. **Marketing "AI photo ID" vs. field OCR accuracy:** Commercial sites market instant camera lookup, while empirical `Tesseract.js` evidence (`S060`) warns stamped/oily nameplates fail frequently on `0`/`O` and `1`/`I`.
