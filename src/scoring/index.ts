import type { Venue, PlanBlock, ActivityType, ScoredVenue, ScoreHints } from '../types/index.js'
import type { History } from '../types/index.js'

// ─── Activity → ScoreHint mapping ─────────────────────────────────────────────

const ACTIVITY_SCORE_MAP: Record<ActivityType, (keyof ScoreHints)[]> = {
  'breakfast':       ['breakfast'],
  'brunch':          ['brunch', 'breakfast'],
  'coffee':          ['coffeeHopping', 'reading'],
  'reading-coffee':  ['reading', 'coffeeHopping'],
  'work-coffee':     ['working', 'coffeeHopping'],
  'lunch':           ['lunch', 'brunch'],
  'coffee-hopping':  ['coffeeHopping'],
  'afternoon-coffee':['coffeeHopping', 'reading'],
  'dinner':          ['dinner', 'lunch'],
  'cocktail-bar':    ['cocktail', 'dateNight'],
  'bar':             ['cocktail', 'casual'],
  'dessert':         ['coffeeHopping', 'reading'],
  'casual-drinks':   ['casual', 'cocktail'],
}

// Category filters — hard filter for some blocks
const ACTIVITY_CATEGORY_FILTER: Partial<Record<ActivityType, string[]>> = {
  'cocktail-bar': ['bar', 'cocktail', 'nightlife', 'lounge'],
  'bar':          ['bar', 'pub', 'cocktail', 'nightlife'],
  'dinner':       ['restaurant', 'bistro', 'dining', 'cafe', 'bar'],
  'breakfast':    ['cafe', 'coffee', 'bakery', 'restaurant', 'brunch'],
  'brunch':       ['cafe', 'brunch', 'restaurant', 'bistro'],
  'lunch':        ['restaurant', 'cafe', 'bistro', 'warung', 'food'],
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

function matchScore(venue: Venue, block: PlanBlock): number {
  const hints = venue.scoreHints
  const fields = ACTIVITY_SCORE_MAP[block.activityType] ?? []
  let score = 0

  for (const field of fields) {
    score += hints[field] ?? 0
  }

  return Math.min(score, 15) // cap at 15
}

function featureScore(venue: Venue, block: PlanBlock): number {
  const features = venue.features.map(f => f.toLowerCase())
  const desc = venue.description.toLowerCase()
  let score = 0

  // Award points for relevant features
  if (block.activityType === 'reading-coffee' || block.activityType === 'work-coffee') {
    if (features.some(f => f.includes('wifi') || f.includes('plug'))) score += 2
    if (desc.includes('quiet') || desc.includes('peaceful')) score += 2
  }
  if (block.activityType === 'cocktail-bar' || block.activityType === 'bar') {
    if (features.some(f => f.includes('cocktail') || f.includes('spirits'))) score += 3
  }
  if (block.activityType === 'coffee-hopping') {
    if (desc.includes('specialty') || desc.includes('single origin')) score += 3
  }

  return Math.min(score, 8)
}

function vibeScore(venue: Venue, block: PlanBlock): number {
  const desc = venue.description.toLowerCase()
  let score = 0

  if (['reading-coffee', 'work-coffee', 'coffee'].includes(block.activityType)) {
    if (desc.includes('aesthetic') || desc.includes('instagram')) score += 1
    if (desc.includes('cozy') || desc.includes('cosy')) score += 2
  }

  if (['dinner', 'cocktail-bar'].includes(block.activityType)) {
    const hints = venue.scoreHints
    score += Math.min(hints.dateNight ?? 0, 4)
  }

  if (block.activityType === 'coffee-hopping') {
    if (desc.includes('unique') || desc.includes('concept')) score += 2
  }

  return Math.min(score, 6)
}

function noveltyScore(venue: Venue, history: History): number {
  const recentVisits = history.entries.filter(e => e.venueId === venue.id).length
  if (recentVisits === 0) return 3
  if (recentVisits === 1) return 1
  return 0
}

function distancePenalty(
  venue: Venue,
  previousVenue: Venue | undefined
): number {
  if (!previousVenue) return 0
  const areaOverlap = venue.area.filter(a => previousVenue.area.includes(a)).length
  if (areaOverlap > 0) return 0   // same area — no penalty
  return 2                         // different area — small penalty
}

function buildReasoning(venue: Venue, block: PlanBlock, score: ScoredVenue): string[] {
  const reasons: string[] = []
  const hints = venue.scoreHints

  const primaryFields = ACTIVITY_SCORE_MAP[block.activityType] ?? []
  for (const field of primaryFields) {
    const val = hints[field] ?? 0
    if (val >= 2) {
      const label = {
        reading: 'great for reading',
        working: 'laptop-friendly',
        coffeeHopping: 'strong coffee credentials',
        breakfast: 'solid breakfast options',
        brunch: 'popular for brunch',
        lunch: 'good lunch spot',
        dinner: 'strong dinner menu',
        cocktail: 'known cocktail program',
        dateNight: 'good date-night vibe',
        casual: 'casual and relaxed',
        lively: 'lively atmosphere',
      }[field] ?? field
      reasons.push(label)
    }
  }

  if (score.noveltyScore === 3) reasons.push("you haven't been here before")
  if (score.distancePenalty === 0 && reasons.length > 0) reasons.push('conveniently located')

  return reasons.slice(0, 3)
}

// ─── Public API ───────────────────────────────────────────────────────────────

export function scoreVenue(
  venue: Venue,
  block: PlanBlock,
  history: History,
  previousVenue?: Venue
): ScoredVenue {
  const match = matchScore(venue, block)
  const feature = featureScore(venue, block)
  const vibe = vibeScore(venue, block)
  const novelty = noveltyScore(venue, history)
  const penalty = distancePenalty(venue, previousVenue)

  const total = match + feature + vibe + novelty - penalty

  const scored: ScoredVenue = {
    venue,
    matchScore: match,
    featureScore: feature,
    vibeScore: vibe,
    noveltyScore: novelty,
    distancePenalty: penalty,
    total,
    reasoning: [],
  }

  scored.reasoning = buildReasoning(venue, block, scored)
  return scored
}

/**
 * Filter venues by category relevance for a given activity.
 * Returns all venues if no strong filter is needed.
 */
export function filterCandidates(venues: Venue[], block: PlanBlock): Venue[] {
  const allowedCats = ACTIVITY_CATEGORY_FILTER[block.activityType]
  if (!allowedCats) return venues

  const matching = venues.filter(v =>
    v.category.some(c => allowedCats.some(a => c.toLowerCase().includes(a)))
  )

  // If filter is too strict and yields <5 results, fall back to all venues
  return matching.length >= 5 ? matching : venues
}

export function rankVenues(
  venues: Venue[],
  block: PlanBlock,
  history: History,
  previousVenue?: Venue,
  limit = 5
): ScoredVenue[] {
  const candidates = filterCandidates(venues, block)

  return candidates
    .map(v => scoreVenue(v, block, history, previousVenue))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
}
