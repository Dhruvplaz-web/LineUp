# Impact Metrics, SQLite Production & Dashboard UX Research

**Date:** `2026-12-20`  
**Scope:** Focused research supporting PartRescue's Admin metrics, Cluster Risk, SQLite deployment review, and honest analytics UX.  
**Evidence labels:** `VERIFIED` (primary source/docs inspected), `SECONDARY` (search summary of public docs/articles), `INFERRED` (reasoning from evidence).

---

## 1. Sources (18 Distinct Public Sources)

| # | Area | Source | URL | Access Date | Label | Key Finding (Paraphrased) |
|---|---|---|---|---|---|---|
| R01 | SQLite WAL | SQLite Official Docs — Write-Ahead Logging | https://sqlite.org/wal.html | 2026-12-20 | `SECONDARY` | WAL improves read/write concurrency but **keeps a single-writer constraint**; requires local filesystem shared memory (`-shm`), **never NFS/SMB**. |
| R02 | SQLite Backups | SQLite Official Docs — Online Backup API | https://sqlite.org/backup.html | 2026-12-20 | `SECONDARY` | Raw `cp` on a live WAL DB risks corruption; use Online Backup API or `VACUUM INTO 'backup.db'`. |
| R03 | SQLite Concurrency | SQLite Official Docs — `VACUUM INTO` | https://sqlite.org/lang_vacuum.html | 2026-12-20 | `SECONDARY` | Clean, compacted point-in-time snapshot of a live DB without stopping reads/writes. |
| R04 | PaaS Persistence | Render Docs — Disks & Ephemeral FS | https://render.com/docs/disks | 2026-12-20 | `SECONDARY` | **Free web services have ephemeral disks** (SQLite resets on redeploy/restart) and cannot attach persistent disks; paid plans required for persistent mounts. |
| R05 | PaaS Cold Starts | Render Docs — Free Web Services | https://render.com/docs/free | 2026-12-20 | `SECONDARY` | Free services **spin down after 15 min idle**; next request takes ~1 minute cold start (demo must warm server first). |
| R06 | CMMS Metrics | MaintainX — MTTR & ROI Benchmarks | https://www.getmaintainx.com | 2026-12-20 | `SECONDARY` | Vendor pages advertise aggressive upper bounds (~30–38% MTTR reduction); treat as **vendor claims**, discount 40–50% for honest Year-1 projections. |
| R07 | CMMS Metrics | Fiix (Rockwell) — Maintenance KPIs | https://fiixsoftware.com | 2026-12-20 | `SECONDARY` | Anchors ROI on pre-implementation MTTR baseline, PM compliance, and expedited freight savings. |
| R08 | CMMS Metrics | Limble CMMS — Payback & Inventory | https://limble.com | 2026-12-20 | `SECONDARY` | Tracks actual vs. projected payback month alongside parts linked to work orders. |
| R09 | CMMS Critique | Oxmaint — Realistic CMMS ROI | https://oxmaint.com | 2026-12-20 | `SECONDARY` | Generic ROI calculators overstate gains without a historical 6–12 mo baseline and full implementation costs. |
| R10 | Downtime Cost | Siemens Senseye — True Cost of Downtime | https://www.siemens.com/global/en/company/insights/true-cost-of-downtime.html | 2026-12-20 | `SECONDARY` | Large-plant benchmark (`$1.4T/yr` Fortune 500, `$36k–$85k/hr` FMCG); **not directly transferable to small Hingna MSMEs** — keep cost/hr adjustable. |
| R11 | India MSME Claims | MachineryFix — MSME Downtime Range | https://www.machineryfix.in | 2026-12-20 | `SECONDARY` | Vendor blog claims ₹50,000 to >₹5 lakh/hr Indian MSME downtime; explicitly flag as **unverified vendor claim**, not peer-reviewed study. |
| R12 | Pooling Research | arXiv: Hybrid Lateral Transshipment | http://arxiv.org/abs/2203.16259v1 | 2026-12-20 | `VERIFIED` | Peer-location emergency transshipment reduces stockouts versus isolated plant stores — justifies cluster-risk visibility (`<= 1` holder within 10 km). |
| R13 | Crowdsourced Freshness | arXiv: Mobile Crowdsourcing Queueing | http://arxiv.org/abs/2606.18392v1 | 2026-12-20 | `VERIFIED` | Human-in-the-loop confirmation keeps dynamic availability honest instead of relying on stale self-reports. |
| R14 | Accessible Charts | W3C WAI — Graphics / ARIA Semantics | https://www.w3.org/TR/graphics-aria-1.0/ | 2026-12-20 | `SECONDARY` | Inline SVG charts need `role="img"` + descriptive `aria-label` / `aria-labelledby`, never color alone. |
| R15 | Empty States | IBM Carbon Design System — Empty States | https://carbondesignsystem.com/patterns/empty-states-pattern/ | 2026-12-20 | `SECONDARY` | Empty charts should show plain-language explanation + next action rather than blank boxes or false `0%`. |
| R16 | Data Viz UX | USWDS — Accessible Data Visualization | https://designsystem.digital.gov | 2026-12-20 | `SECONDARY` | Reduce interaction cost; provide direct text labels and takeaways without requiring hover. |
| R17 | Peer Impact Page | `Himanshu-joshi986/purza` (Idea Only) | https://github.com/Himanshu-joshi986/purza | 2026-12-20 | `VERIFIED` | Unlicensed peer repo displays **median** time-to-part, hidden-stock hit rate, holder answer rate, and ₹ downtime meter alongside simulated disclaimer. |
| R18 | Peer Impact Page | `shaanshuklaoriginal/purjalink` (Idea Only) | https://github.com/shaanshuklaoriginal/purjalink | 2026-12-20 | `VERIFIED` | Unlicensed peer repo surfaces unmet-demand dealer signals alongside SLA metrics. |

---

## 2. Three Small Improvements Selected & Implemented (`AdminPage.tsx` + `admin.ts`)
1. **Median alongside mean** for `Time to first quote` (excludes pending & decline-only requests, counts pending separately) — resists outlier skew (`R17`, `R09`).
2. **Assumptions Panel with BOTH adjustable sliders** (`downtimeCostPerHour` AND `baselineExternalHours`, persisted in SQLite `settings`) + explicit vendor-claim caveat (`R06`, `R09`, `R10`, `R11`).
3. **Two accessible plain-SVG charts** (`Request Outcomes` and `Network Stock by Estate`) with `role="img"`, descriptive `aria-label`, units, `Simulated data` tags, and explicit empty states (`R14`, `R15`, `R16`).

*Also fixed in `admin.ts`:* `holderResponseRatePct` now excludes `no_response` targets auto-closed when another holder won (`R09` honest denominator!).
