# Implementation Plan

## Phase 1: Foundation (Complete)

- [x] TypeScript project setup with strict config
- [x] Core type definitions (`Venue`, `PlanBlock`, `WeekendPlan`, `History`)
- [x] `DatasetProvider` interface with `ManualProvider`, `GooglePlacesProvider`, `FoursquareProvider` stubs
- [x] File-based storage layer (`Storage` class)
- [x] Maps utility module (free Google Maps deep links)

## Phase 2: Data Pipeline (Complete)

- [x] HTML scraper for manual.co.id/directory
- [x] Directory page parser (`parseDirectoryPage`)
- [x] Venue detail page parser (`parseVenuePage`)
- [x] Pagination support
- [x] Rate limiting (p-limit) + retry logic (p-retry)
- [x] Rule-based enrichment engine (`enricher.ts`)
- [x] 30+ enrichment rules across 8 score dimensions
- [x] Category-based base scores
- [x] Seed dataset (20 Jakarta venues)

## Phase 3: Planning Engine (Complete)

- [x] Input parser with keyword-based activity detection
- [x] Sequential time assignment with travel buffers
- [x] Scoring engine: match + feature + vibe + novelty - distance
- [x] Category filtering for activity types
- [x] History-based novelty penalties
- [x] Area-based distance estimation
- [x] Recommender: picks unique venues per block in sequence
- [x] Route travel info with directions URLs

## Phase 4: CLI (Complete)

- [x] `weekend scrape` command with progress indicator
- [x] `weekend plan <file>` command with formatted output
- [x] `weekend history add/list/clear` commands
- [x] `weekend profile show` command
- [x] Full-route Google Maps URL in output

## Phase 5: Testing (Complete)

- [x] Parser tests (16 tests)
- [x] Scraper/enricher tests (14 tests)
- [x] Scoring tests (9 tests)
- [x] Planner integration tests (11 tests)
- [x] Maps utility tests (11 tests)
- [x] **Total: 61 tests, 100% passing**

## Phase 6: Documentation (Complete)

- [x] README with usage examples
- [x] ARCHITECTURE.md with system design
- [x] IMPLEMENTATION_PLAN.md
- [x] Inline code documentation

## Future Roadmap

### Short term
- User preferences (price range, area filters) applied to scoring
- Sunday planning (different venue set from Saturday)
- Export to calendar (.ics)
- Prettier HTML output format

### Medium term
- Google Places API integration for live venue search
- Foursquare tips integration for richer descriptions
- Area clustering optimization (minimize travel)
- Multi-day planning (Saturday + Sunday)

### Long term
- Web UI wrapper
- Shared plan links
- Community-sourced venue ratings
- Integration with reservation systems
