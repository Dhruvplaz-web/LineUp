# Design Note 03 — Handover Pickup Code (`PK-XXXX`) & Gate-Pass QR

Inspired by **KAMAMESHI** (`S123`, Japan), **Purzaping** (`S040`), and **PartKhoj** (`S036`), factory security guards and runners need fast, unmistakable proof-of-handover without typing long request IDs. Inside the atomic acceptance SQLite transaction, PartRescue now generates both a `GP-XXXXX` gate-pass ID and a short `PK-XXXX` pickup code, rendered both as text and as a pure-SVG QR code inside the printable Gate-Pass modal using `react-qr-code` (`v2.2.0`, `MIT`, `19.5 KB` unpacked, zero network calls). Works 100% offline.
