# Silicon Empire

1970年創業の小規模CPUメーカーから半導体産業の成長と技術革新を描く経営シミュレーション。

## Stack
- TypeScript / Vite
- Phaser 3 (planned; current interface is DOM/CSS)
- Browser localStorage (save system)
- Node.js test runner + jsdom (UI behavior tests)

## Phases
| Phase | Scope | Completion gate |
|---|---|---|
| 0 | Time, company state, finance, save/load | AI actually plays and verifies core loop and save restoration |
| 1 | Factory grid, construction and equipment | Facility placement, costs, equipment, upkeep and save/load verified |
| 2 | Production lines, materials, utilities, logistics | Complete production chain works |
| 3 | CPU design, specifications and product lifecycle | Designed CPU can be manufactured |
| 4 | R&D, staff, finance and management | Long-term decisions have trade-offs |
| 5 | Market, sales, pricing, demand and competitors | Products compete in a functioning market |
| 6 | Expansion and global operations | Multiple sites can be managed |
| 7 | Advanced process and packaging technologies | Technology changes production economics |
| 8 | Historical and speculative industry simulation | Long-run simulation remains coherent |

## Current implementation
- Phase 0 baseline: simulation clock, 1x/2x/4x/8x speed and pause, cash/debt/reputation, save/load.
- Phase 1 implementation: 18×10 factory plot, four building types, rotation, construction costs, upkeep, equipment installation, demolition and facility inspection. Automated tests pass; final real-browser demonstration is deferred to the final verification stage.
- Phase 2 in progress: raw-material orders, standard 72-hour delivery (every third shipment adds 24 hours for port congestion), warehouse capacity, factory production lines, silicon-die output, material consumption and hourly electricity costs. Workbench-equipped factories produce one die every 6 hours instead of 8. Inspection-equipped lines classify dies as uninspected, qualified or rejected; the deterministic prototype flags one defect per ten inspected dies and adds $5/hour in inspection electricity. Electrical load is capped (base line 1.00, workbench +0.25, inspection +0.50; initial capacity 2.00), with lower-priority lines paused on overload. Each buildable substation adds 2.00 capacity ($220,000 construction; $300/day upkeep). A deterministic four-hour grid outage occurs every 1,440 simulated hours; production and electricity charges stop until restoration. Multiple warehouses aggregate storage capacity (base 200 + 1,000 per warehouse); shipments that reach zero ETA wait when storage is full, and capacity-blocked shipments are received in FIFO order. Warehouse demolition is blocked if remaining capacity cannot hold current stock and inbound orders. A 180-day logistics stress test verifies two-line production, inspection yield, 72/96-hour deliveries, warehouse reservations and save/load determinism. The inventory panel estimates material coverage from line throughput and inbound ETAs, warning when supply may not cover the maximum 96-hour lead time or a shipment is capacity-blocked.
- Phase 3 in progress: CPU design inputs (architecture, word width, cores, clock and process), transistor/die-area/performance/yield/cost estimates, and deterministic yield accounting. CPU manufacturing runs as timed production lots: the player chooses 1–1,000 units, inputs and assembly cost are reserved at start, one unit completes per design-dependent 2–24 simulated hours, and completed lots survive save/load. Pause stops progress. Active lots lock the design to prevent specification mixing. A timed CPU performance/quality inspection stage separates uninspected units from A-grade, B-grade and rejected units. Multiple CPU SKUs are now supported (up to 100 including the legacy main SKU); each SKU has independent design, manufacturing order, uninspected inventory, grade-A/B stock, rejects, yield remainder and inspection history. SKU cost accounting now carries actual weighted-average procurement cost from wafers and chemicals into die inventory, transfers that cost into qualified/scrap die pools, and adds packaging material plus assembly cost to each CPU lot. Inspection cost is then added to A/B inventory or recorded as reject loss. Shared silicon-die and packaging-chemical inventories remain company-wide. The SKU portfolio allows selection and independent progress; sales and market pricing remain outstanding.
- CPU工程の能力割当: SKUごとにCPU組立ライン1基と検査設備1基を割り当て可能。同一工程の設備枠はSKU間で重複割当できず、検査設備は検査台付き工場に限定。別SKUは別ライン/検査台で同時進行でき、割当はセーブ対象。旧セーブは未割当として移行し、既存ロットは互換性のため継続。
- Sales and market competition are not implemented yet; those are later phases. Phase 2 currently produces generic silicon dies as an intermediate material.

Phase advancement requires actual gameplay and verification; code review alone is insufficient. Detailed status and outstanding checks are in `docs/PHASE1_TEST_LOG.md`. GUI usability review and prioritized improvement backlog: `docs/GUI_UX_REVIEW.md`.
Current development status and the proposed Phase 8+ roadmap: `docs/DEVELOPMENT_STATUS_AND_PHASE8_PLUS_BACKLOG.md`.

## Run
```sh
npm install
npm run dev
npm run build
npm test
```
