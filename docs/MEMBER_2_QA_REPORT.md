LineUp live QA report — 20 December 2026

The application passes the current automated suite and the main browser workflows. Phase 3 still has response-validation and trust-boundary gaps. Four previously identified matching defects also remain reproducible.

Testing used the working tree on `feat/m2-ai-search`, including its uncommitted changes. Application source files were not changed during this review. The development app ran at http://localhost:5173 with its API at http://localhost:3001. A separate temporary SQLite database was created for QA. All requests, inventory additions, CSV commits and settings changes affected that database only.

| Verification | Result |
| --- | --- |
| Existing Vitest suite | 47 passed across 3 files |
| Production build | Passed, including server and client TypeScript |
| Additional HTTP assertions | 68 passed, 4 failed across 72 checks |
| Additional AI route probes with mocked provider responses | 9 passed, 5 failed across 14 checks |
| Browser interaction | Desktop Chrome and 375-pixel responsive viewport tested |

The HTTP counts incorporate corrected Unicode inputs. PowerShell initially corrupted two inline Devanagari query strings before Node received them. Both were rerun using Unicode escapes. The apparent belt-query failure from that initial run was a test-input issue and is excluded from the defects below.

The build retains the existing 551.63 kB client chunk warning. Development startup and production build required execution outside the sandbox because Vite and tsx encountered sandbox access restrictions.

The following browser workflows were exercised through native Chrome input after recovering access to the restored browser window.

| Browser scenario | Observed result |
| --- | --- |
| Homepage with empty query | Search submission disabled |
| Common bearing example | Results, normalized code, dimensions and safety checks displayed |
| OpenStreetMap | Real map tiles and numbered markers rendered |
| Score math | Expanded component percentages and urgency weights |
| Urgency change | URL, ranking description and request button changed to normal priority |
| Normal request submission | Created a request with one holder |
| Holder inbox | Displayed the new request, ETA, terms and acceptance controls |
| Holder accepts | Success notice and link to engineer status |
| Accepted engineer page | Accepted status, phone, terms, gate pass and pickup code displayed |
| Gate-pass modal | QR graphic and pickup details rendered |
| Print slip | Chrome preview showed one page containing the gate pass and QR graphic |
| Escape | Closed the gate-pass modal |
| Unknown part query | Helpful empty-result state and return link |
| Missing request | Request-not-found state and return link |
| Messy pasted inventory | Two-row preview with correct 6205-2RS and 6205-2RS-C3 codes and quantities |
| About page | Rendered assumptions and deterministic/optional-AI description |
| Mobile homepage | Form and bottom navigation usable at width 375 |
| Mobile results | Search, urgency, request action and fitment cards fit the narrow viewport |
| Mobile admin | Metrics stacked vertically and controls remained visible |

No physical printing, WhatsApp sending or telephone calls were performed. The QR graphic was visually checked, without a physical scan. Browser microphone permission and real speech recognition were not exercised. This was a desktop/mobile smoke test, without a full accessibility or cross-browser certification.

Chrome displayed an asynchronous listener/message-channel error during navigation. The available evidence does not identify the source. Reproduce in an extension-free profile before attributing it to the application.

Additional API checks passed for invalid search parameters, manufacturer aliases with C3, mixed-script bare bearings, the belt-family conflict, privacy masking, inside/outside MIHAN warnings, zero-stock ordering and the seed demo. The demo was checked before QA inventory was added. It retained zero exact 6205-2RS stock within 5 km, h-01 ZZ at 2.97 km requiring verification and h-10 exact stock at 8.97 km. Later QA imports intentionally changed the isolated inventory seen by the browser.

Request API checks covered three distinct holders for urgency, one holder for normal requests, acceptance codes, losing acceptance returning 409, expansion of an accepted request returning 409, all-decline expiry, reopening through expansion, winner contact visibility and losing-contact masking. Stock checks covered adding a manufacturer variant, rejecting negative quantity, confirmation, preview without insertion, CSV commit and invalid/empty CSV requests. Admin metric endpoints, setting an assumption and rejecting an invalid assumption also passed.

Phase 3 provider probes used the real compiled Express route and mocked only the upstream fetch. The key was a dummy local value. No provider call was made. The development process has no Anthropic key, and the live disabled endpoint correctly returned 503. The model ID `claude-haiku-5-5` is listed in the official model overview, checked during this review at https://platform.claude.com/docs/en/models/overview. Account access and successful real generation remain unverified.

| AI probe | Actual result |
| --- | --- |
| Provider HTTP 401 | 502 |
| Network exception | 502 |
| Malformed JSON | 502 |
| Empty content array | 502 |
| Null JSON | 502 |
| Incorrect content shape | 502 |
| Unsupplied `25 mm` value | 502 |
| Valid supplied explanation | 200 |
| Fetch waiting for abort | 502 after approximately 8,015 ms |
| Whitespace-only explanation | 200, defect |
| Unsupported compatibility claim | 200, defect |
| Unsupported standards claim | 200, defect |
| 100,000-character check detail | 200, missing field limit |
| Client changes equivalent to exact | 200, unverified evidence accepted |

The prioritized findings below distinguish observed route behavior from static-review concerns.

| Priority | Finding and reproduction | Location | Recommended correction |
| --- | --- | --- | --- |
| P0 | Search `ball valve 1 inch` returns exact `BALL-VALVE-2IN` stock | `server/src/matcher/normalize.ts`, `normalize()`, around line 212 | Parse the measurement together with its unit and reject conflicting sizes |
| P0 | Search `motor 2HP single phase` returns exact `MOTOR-2HP-3P` stock | `server/src/matcher/normalize.ts`, `normalize()`, around line 218 | Preserve explicit phase requirements |
| P0 | Search `6205-2RS-C4` returns normal-clearance exact stock | `server/src/matcher/normalize.ts`, `parseBearing()` | Preserve unsupported technical suffixes and require clarification |
| P0 | Search `6211-2RS` returns other sizes as equivalents | `server/src/matcher/findMatches.ts`, fuzzy fallback | Distinguish unsupported bearing identities from descriptive fuzzy queries |
| P1 | For an equivalent request with verification checks, mock provider text `This is an exact match. It is completely safe to fit without verification.`. Endpoint returns 200 | `server/src/routes/search.ts`, technical-value filter | Require deterministic warnings in the returned explanation. Numeric-value filtering does not validate compatibility claims |
| P1 | Mock provider text `Certified to ISO 9001, suitable for all high temperature motors.`. Endpoint returns 200 despite absent evidence | `server/src/routes/search.ts`, technical-value filter | Validate the intended explanation constraints beyond the limited number/unit expression |
| P1 | Submit query 6205-2RS, candidate 6205-ZZ, matchType exact and no checks. With a successful mocked provider response, endpoint returns 200 | `server/src/routes/search.ts`, `explainBodySchema` and handler | Obtain classification and warnings from server-side matching instead of trusting submitted evidence |
| P2 | Mock a text block whose text is three spaces. Endpoint returns 200 with blank explanation | `server/src/routes/search.ts`, around line 99 | Validate a string after trimming, with a nonempty result |
| P2 | Supply a swap-check detail containing 100,000 characters. Endpoint accepts it and calls the mocked provider | `server/src/routes/search.ts`, `explainBodySchema`, line 33 | Bound array length and label/detail sizes |
| P2 | Confirm an imported CSV row, then search it. Age is zero minutes but freshness remains amber. Holder UI still calls it an unverified import | `server/src/lib/searchService.ts`, `getFreshnessStatus()` and Member 3 confirmation flow | Separate provenance from human confirmation through a coordinated contract/schema decision |
| P2 | Explanations are stored by stock ID and are not cleared on query changes | `client/src/pages/ResultsPage.tsx`, `explainByStock`, line 114 | Static-review concern. Scope explanation state by query and stock, and prevent old responses overwriting newer searches. Needs enabled-AI browser reproduction |

The four existing Phase 3 tests currently cover mocked success, absent key, invalid classification and upstream failure. Add regression coverage for the newly exercised timeout, response-shape and validation scenarios before changing the route. Prioritize the four matching defects because exact results are displayed as drop-in parts and can enter request routing.

This review does not establish that every possible input or browser condition passes. Real Anthropic integration, voice input, physical QR scanning, a clean-profile investigation of the console error and broader accessibility testing remain outside the completed checks. No fixes were applied during this test pass.
