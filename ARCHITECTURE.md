# Architecture

## Overview

Manual Weekend Planner is a pure TypeScript CLI application. No database, no external APIs at runtime, no LLM dependencies.

```
Input text → Parser → Plan Blocks → Recommender → Scored Venues → Formatted Plan
                                         ↑
                                   Venues Dataset (JSON)
                                   History (JSON)
```

## Directory Structure

```
src/
├── cli/           Entry point, command routing, output formatting
├── parser/        Input text → PlanBlock[]
├── planner/       Orchestrator: ties parser + recommender together
├── recommender/   Block → best venue selection
├── scoring/       Venue scoring algorithms
├── route/         Travel distance estimation, route validation
├── dataset/       Scraper, provider pattern, HTML parsers
├── storage/       Read/write JSON files (venues, history, profile)
├── maps/          Free Google Maps deep link generation
└── types/         Shared TypeScript interfaces

data/
├── venues.json    Normalized venue dataset (20 seed venues included)
├── history.json   Visited venues log
└── profile.json   User preferences
```

## Core Modules

### Parser (`src/parser/`)

Converts free-text input into structured `PlanBlock[]`.

**Input:**
```
Saturday
- Breakfast
- Coffee and reading
- Coffee hopping
- Dinner
```

**Output:**
```ts
[
  { label: 'Breakfast', activityType: 'breakfast', time: '08:00', duration: 60 },
  { label: 'Coffee and reading', activityType: 'reading-coffee', time: '10:00', duration: 90 },
  ...
]
```

Activity detection uses a priority-ordered keyword map. Times are assigned sequentially, with travel buffers between blocks to prevent overlap.

### Dataset / Enricher (`src/dataset/`)

**Provider pattern** allows multiple data sources:

```ts
interface DatasetProvider {
  name: string
  fetchVenues(): Promise<RawVenue[]>
}
```

Implementations:
- `ManualProvider` — scrapes manual.co.id/directory (live)
- `GooglePlacesProvider` — stub (requires API key)
- `FoursquareProvider` — stub (requires API key)

**Enricher** converts `RawVenue → Venue` with computed `scoreHints`:

Rules are deterministic keyword matches against description + features:
- `"specialty coffee"`, `"single origin"` → `coffeeHopping += 3`
- `"quiet"`, `"calm"`, `"reading"` → `reading += 2`
- `"cocktail"`, `"spirit collection"` → `cocktail += 3`
- `"work from cafe"`, `"fast wifi"` → `working += 2`

Category base scores are also applied (e.g., `Bar` category → `cocktail: 2`).

### Scoring (`src/scoring/`)

Each venue is scored against a block using four components:

```
total = matchScore + featureScore + vibeScore + noveltyScore - distancePenalty
```

| Component | What it measures |
|-----------|-----------------|
| `matchScore` | Direct scoreHint alignment with activity type |
| `featureScore` | Specific feature tags relevant to the block |
| `vibeScore` | Atmospheric fit (quiet for reading, romantic for date night) |
| `noveltyScore` | 3 if unvisited, 1 if visited once, 0 if visited multiple times |
| `distancePenalty` | 2 if venue is in a different area from previous stop |

### Recommender (`src/recommender/`)

For each block in sequence:
1. Filter out already-used venues (prevent duplicates within a plan)
2. Score remaining candidates
3. Select the top scorer
4. Attach travel info from previous venue

### Route (`src/route/`)

Distance estimation is area-based (no geocoding API):
- Same area → 1.5km
- Different area → 4.0km

Travel time assumes Jakarta traffic: ~15 min/km, minimum 10 min.

### Maps (`src/maps/`)

All maps links are free Google Maps deep links:
- Search: `https://www.google.com/maps/search/?api=1&query=<address>`
- Directions: `https://www.google.com/maps/dir/?api=1&origin=...&destination=...`
- Multi-stop route: adds `&waypoints=` param

No API keys required.

### Storage (`src/storage/`)

Simple file-based persistence:

```ts
class Storage {
  readVenues(): Venue[]
  writeVenues(venues: Venue[]): void
  readHistory(): History
  writeHistory(history: History): void
  readProfile(): UserProfile
  writeProfile(profile: UserProfile): void
}
```

### CLI (`src/cli/`)

Built on `commander`. Commands:
- `weekend scrape` — fetch + normalize venues
- `weekend plan <file>` — generate itinerary
- `weekend history add <name>` — mark visited
- `weekend history list` — show visited
- `weekend history clear` — reset
- `weekend profile show` — display profile

## Data Flow: Planning

```
1. Read input.txt
2. parseInput() → { day, blocks: PlanBlock[] }
3. storage.readVenues() → Venue[]
4. storage.readHistory() → History
5. For each block:
   a. filterCandidates(venues, block)
   b. rankVenues() → ScoredVenue[]
   c. Pick top scorer
   d. buildTravelInfo(previousVenue, selectedVenue)
6. Assemble WeekendPlan
7. Print formatted output
```

## Data Flow: Scraping

```
1. ManualProvider.fetchVenues()
2. discoverVenueUrls() — paginate directory
3. For each URL: fetchPage() + parseVenuePage()
4. normalizeVenues() → enrichment rules applied
5. storage.writeVenues()
```

## Extension Points

**New data provider:**
```ts
class MyProvider implements DatasetProvider {
  name = 'MyProvider'
  async fetchVenues(): Promise<RawVenue[]> { ... }
}
```

**New enrichment rule:**
```ts
{ keywords: ['soundproofed', 'quiet zone'], field: 'reading', score: 3 }
```

**New activity type:**
Add to `ActivityType` union, add to `ACTIVITY_KEYWORDS`, `DEFAULT_TIMES`, `DEFAULT_DURATIONS`, and `ACTIVITY_SCORE_MAP`.
