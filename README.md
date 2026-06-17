# Manual Weekend Planner

A production-quality TypeScript CLI that generates curated weekend itineraries for Jakarta, sourcing venue intelligence from [Manual Directory](https://manual.co.id/directory/).

```
08:00  Breakfast
       Akbar Bakery & Coffee — Menteng
       → solid breakfast options

10:00  Coffee and reading
       Anomali Coffee Senopati — Senopati
       → great for reading, strong coffee credentials

13:00  Lunch
       Cassis Kitchen — Kebayoran Baru
       → good lunch spot

15:00  Coffee hopping
       Tanamera Coffee Kemang — Kemang
       → strong coffee credentials

19:00  Dinner
       Union Jakarta — SCBD
       → strong dinner menu

21:00  Cocktail bar
       Copper Chimney — Kemang
       → known cocktail program, good date-night vibe
```

## The Value is Venue Selection

This planner understands the difference between:

- A **specialty coffee** destination vs. a **reading cafe** vs. a **WFC** spot
- A **brunch bistro** vs. a **lunch warung** vs. a **dinner restaurant**
- A **craft cocktail bar** vs. a **casual bar** vs. a **nightclub**

The recommendation engine uses rule-based enrichment to infer venue character from descriptions, categories, and features — no LLM APIs, no paid services, fully deterministic.

## Setup

```bash
npm install
```

## Commands

### Scrape venue data

```bash
npx tsx src/cli/index.ts scrape
```

Crawls manual.co.id/directory, extracts venue metadata, enriches with rule-based scoring, and writes to `data/venues.json`.

A curated seed dataset of 20 Jakarta venues is included in `data/venues.json` — skip scraping to use it immediately.

### Plan a weekend

Create an input file:

```
Saturday

- Breakfast
- Coffee and reading
- Lunch
- Coffee hopping
- Dinner
- Cocktail bar
```

Then run:

```bash
npx tsx src/cli/index.ts plan input.txt
```

Or with output saved:

```bash
npx tsx src/cli/index.ts plan input.txt --output plan.json
```

### Manage history

```bash
# Mark a venue visited (affects future recommendations)
npx tsx src/cli/index.ts history add "Anomali Coffee Senopati"

# View history
npx tsx src/cli/index.ts history list

# Clear history
npx tsx src/cli/index.ts history clear
```

### Profile

```bash
npx tsx src/cli/index.ts profile show
```

## Input Format

The planner accepts flexible natural language activity labels:

| You write | Interpreted as |
|-----------|---------------|
| Breakfast | breakfast |
| Coffee and reading | reading-coffee |
| Work from cafe | work-coffee |
| Lunch | lunch |
| Coffee hopping | coffee-hopping |
| Dinner | dinner |
| Cocktail bar | cocktail-bar |
| Bar | bar |

Days can be `Saturday`, `Sunday`, or omitted (defaults to Saturday).

## Data

- `data/venues.json` — normalized venue dataset
- `data/history.json` — visited venues (created on first use)
- `data/profile.json` — user preferences (created on first use)

No database required. JSON files only.

## Testing

```bash
npm test
```

61 tests covering parser, scoring, enrichment, maps, and planner integration.

## Architecture

See [ARCHITECTURE.md](./ARCHITECTURE.md) for full system design.
