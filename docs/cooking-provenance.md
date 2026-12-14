# Cooking flips

Bounded addition based on supplied, previously retrieved transcripts, not a claim of watching visual footage:
- Main Jorn video, method 3 (~3:45): https://www.youtube.com/watch?v=ZJKFx-gJweU&t=225s
- Earlier background video, NPC omelet method (9:45): https://www.youtube.com/watch?v=xWSbb1toNkA&t=585s

FOREVER sources verified by orchestrator on 2026-12-14:
- https://www.wowhead.com/forever/spell=18239 — Cooking 225, fire, 3 seconds, no cooldown; 13754 + 3713 → 13927. Recipe https://www.wowhead.com/forever/item=13940 sold by Kelsey Yance, Booty Bay. No character-level gate inferred from consumption level.
- https://www.wowhead.com/forever/spell=3376 — Cooking 130, fire, 3 seconds, no cooldown; 3685 + 2692 → 3665. Recipe https://www.wowhead.com/forever/item=3682 vendor/quest routes, including quest 296.
- https://www.wowhead.com/forever/item=3665 — NPC sell price 150 copper per output, also explicit in earlier transcript. Not an AH quote.
- https://www.wowhead.com/forever/item=2692 and https://www.wowhead.com/forever/item=3713 — editable Vendor-Tron 1000 references 40c and 160c; listings vary by vendor/reputation, not universal personal prices.
- https://www.wowhead.com/forever/spell=1225457/master-chef — unqualified tooltip says 30%; spell-detail traits #135544/#141613 show ranks 1–5 at 10/20/30/40/50%. Rank defaults to 0; applies to the actual cooking character.

Expected output per craft = 1 + rank × 0.1. Expected net = output price × (1 − AH fee) × expected yield − raw − spice. NPC egg scenario uses no AH fee. Break-even raw price = net output × expected yield − spice; negative thresholds imply no nonnegative raw buy price has expected margin. No-proc results use yield 1. Finite batches do not guarantee the expectation. Fish acquired by fishing still has opportunity cost. No monthly totals or hourly promises.

Source remains exact TSM EU Normal – Alliance. Only four optional cooking IDs were added to subset v8; unknown optional values stay unknown. Vendor supplies use editable references independent of the feed. A single normal updater run fetched the real snapshot; original seven-item history updated locally with the existing history script. Embedded migration captures remain unchanged.
