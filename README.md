# Silicon Empire

1970年創業の小規模CPUメーカーから半導体産業の成長と技術革新を描く経営シミュレーション。

## Stack
- TypeScript / Vite
- Phaser 3 (gameplay rendering foundation)
- Browser localStorage (initial save system)

## Phases
| Phase | Scope | Completion gate |
|---|---|---|
| 0 | Time, company state, finance, save/load | AI actually plays and verifies core loop and save restoration |
| 1 | Factory grid, construction and equipment | Basic facility can be built and operated |
| 2 | Production lines, materials, utilities, logistics | Complete production chain works |
| 3 | CPU design, specifications and product lifecycle | Designed CPU can be manufactured |
| 4 | R&D, staff, finance and management | Long-term decisions have trade-offs |
| 5 | Market, sales, pricing, demand and competitors | Products compete in a functioning market |
| 6 | Expansion and global operations | Multiple sites can be managed |
| 7 | Advanced process and packaging technologies | Technology changes production economics |
| 8 | Historical and speculative industry simulation | Long-run simulation remains coherent |

## Phase 0 baseline
- Simulation clock with pause and 1x / 2x / 4x / 8x speed.
- 360-day game year, 30-day months.
- Cash, debt, reputation and daily operating costs.
- Local save/load and automatic saves.
- Management dashboard and chronicle.

This is a development baseline, not a Phase 0 pass. Phase advancement requires actual AI gameplay and verification; code review alone is insufficient.

## Run
```sh
npm install
npm run dev
npm run build
```
