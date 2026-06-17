// ─── Venue Model ─────────────────────────────────────────────────────────────

export interface ScoreHints {
  reading?: number
  working?: number
  dateNight?: number
  coffeeHopping?: number
  breakfast?: number
  brunch?: number
  lunch?: number
  dinner?: number
  cocktail?: number
  casual?: number
  lively?: number
}

export interface Venue {
  id: string
  name: string
  category: string[]
  area: string[]
  features: string[]
  description: string
  address: string
  openingHours: string[]
  sourceUrl: string
  priceLevel?: number // 1-4
  scoreHints: ScoreHints
}

// ─── Plan Types ───────────────────────────────────────────────────────────────

export type ActivityType =
  | 'breakfast'
  | 'brunch'
  | 'coffee'
  | 'reading-coffee'
  | 'work-coffee'
  | 'lunch'
  | 'coffee-hopping'
  | 'afternoon-coffee'
  | 'dinner'
  | 'cocktail-bar'
  | 'bar'
  | 'dessert'
  | 'casual-drinks'

export interface PlanBlock {
  label: string           // raw user input e.g. "coffee and reading"
  activityType: ActivityType
  time?: string           // e.g. "08:00"
  duration?: number       // minutes
}

export interface PlannedVenue {
  block: PlanBlock
  venue: Venue
  score: number
  reasoning: string
  scheduledTime: string
  mapsUrl: string
  travelFromPrevious?: TravelInfo
}

export interface TravelInfo {
  fromVenue: string
  toVenue: string
  distanceKm: number
  estimatedMinutes: number
  mapsDirectionsUrl: string
}

export interface WeekendPlan {
  day: string
  generatedAt: string
  blocks: PlannedVenue[]
  totalVenues: number
  totalDistanceKm: number
}

// ─── Dataset Provider Interface ───────────────────────────────────────────────

export interface RawVenue {
  name: string
  category?: string[]
  area?: string[]
  features?: string[]
  description?: string
  address?: string
  openingHours?: string[]
  sourceUrl: string
  priceLevel?: number
}

export interface DatasetProvider {
  name: string
  fetchVenues(): Promise<RawVenue[]>
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

export interface ScoredVenue {
  venue: Venue
  matchScore: number
  featureScore: number
  vibeScore: number
  noveltyScore: number
  distancePenalty: number
  total: number
  reasoning: string[]
}

// ─── History ──────────────────────────────────────────────────────────────────

export interface HistoryEntry {
  venueId: string
  venueName: string
  visitedAt: string
  addedManually?: boolean
}

export interface History {
  entries: HistoryEntry[]
}

// ─── User Profile ─────────────────────────────────────────────────────────────

export interface UserProfile {
  preferredAreas?: string[]
  avoidCategories?: string[]
  priceRange?: [number, number]
  notes?: string
}
