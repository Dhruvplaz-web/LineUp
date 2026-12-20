# Third-Party Notices

This upgrade branch (`solo/research-v2-upgrades`) added **one** permissive dependency (`react-qr-code`, `MIT`, `19.5 KB` unpacked) for offline SVG pickup QR rendering on the Gate-Pass modal, and copied **zero** source code, UI copy, styles, or assets from any unlicensed or copyleft repository.

## Added Permissive Runtime Dependencies (v2)

- **react-qr-code** (`v2.2.0`, `MIT`) — Pure SVG QR code rendering (`client`) — https://github.com/rosskhanas/react-qr-code (uses `qrcode-generator` & `prop-types`)
- **three** (`v0.187.0`, `MIT`) & **@types/three** (`v0.187.0`, `MIT`, dev) — Lazy-loaded 3D bearing hero (`HeroScene.tsx`, `client`) — https://github.com/mrdoob/three.js

## Existing Permissive Runtime Dependencies Referenced During Audit

- **PapaParse** (`MIT`) — CSV parsing (`server`) — https://github.com/mholt/PapaParse
- **better-sqlite3** (`MIT`) — SQLite engine (`server`) — https://github.com/WiseLibs/better-sqlite3
- **zod** (`MIT`) — Runtime schema validation (`server`) — https://github.com/colinhacks/zod
- **lucide-react** (`ISC`) — Icon set (`client`) — https://github.com/lucide-icons/lucide

Full licence audit decisions live in [LICENCE_LEDGER.md](./LICENCE_LEDGER.md).
