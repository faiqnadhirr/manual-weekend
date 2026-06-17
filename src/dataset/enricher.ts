import type { RawVenue, Venue, ScoreHints } from '../types/index.js'
import { createHash } from 'crypto'

// ─── Enrichment Rules ─────────────────────────────────────────────────────────

interface Rule {
  keywords: string[]
  field: keyof ScoreHints
  score: number
}

const ENRICHMENT_RULES: Rule[] = [
  // Working / laptop-friendly
  { keywords: ['work from cafe', 'wfc', 'laptop', 'wifi', 'co-working', 'coworking', 'working space', 'power outlet', 'socket'], field: 'working', score: 3 },
  { keywords: ['comfortable', 'spacious', 'natural light', 'quiet', 'calm', 'conducive'], field: 'working', score: 1 },
  { keywords: ['fast wifi', 'strong wifi', 'free wifi'], field: 'working', score: 2 },

  // Reading
  { keywords: ['reading', 'books', 'bookshelf', 'library', 'literary', 'book corner'], field: 'reading', score: 3 },
  { keywords: ['relaxed', 'calm', 'quiet', 'cozy', 'cosy', 'laid-back', 'mellow'], field: 'reading', score: 2 },
  { keywords: ['comfortable', 'lounge', 'sofa', 'armchair'], field: 'reading', score: 1 },

  // Breakfast
  { keywords: ['breakfast', 'all day breakfast', 'morning', 'open early', 'eggs benedict', 'granola', 'toast'], field: 'breakfast', score: 3 },
  { keywords: ['brunch', 'weekend brunch', 'brunch menu'], field: 'breakfast', score: 2 },

  // Brunch
  { keywords: ['brunch', 'weekend brunch', 'brunch menu', 'avocado toast', 'benedict'], field: 'brunch', score: 3 },
  { keywords: ['breakfast', 'all day breakfast'], field: 'brunch', score: 1 },

  // Lunch
  { keywords: ['lunch', 'rice bowl', 'nasi', 'set lunch', 'daily specials', 'bistro'], field: 'lunch', score: 3 },
  { keywords: ['menu', 'food', 'kitchen', 'dine', 'dining'], field: 'lunch', score: 1 },

  // Coffee hopping
  { keywords: ['specialty coffee', 'single origin', 'pour over', 'aeropress', 'v60', 'chemex', 'batch brew', 'espresso bar'], field: 'coffeeHopping', score: 3 },
  { keywords: ['third wave', 'micro-roast', 'roastery', 'direct trade', 'artisan coffee'], field: 'coffeeHopping', score: 3 },
  { keywords: ['coffee menu', 'filter coffee', 'cold brew', 'nitro'], field: 'coffeeHopping', score: 2 },
  { keywords: ['cafe', 'coffee shop', 'kopi'], field: 'coffeeHopping', score: 1 },

  // Dinner
  { keywords: ['dinner', 'evening', 'dinner menu', 'fine dining', 'open late', 'supper'], field: 'dinner', score: 3 },
  { keywords: ['kitchen open', 'dine in', 'restaurant', 'bistro', 'brasserie'], field: 'dinner', score: 2 },
  { keywords: ['mains', 'starter', 'appetizer', 'sharing plates'], field: 'dinner', score: 1 },

  // Cocktail / Bar
  { keywords: ['cocktail', 'mixology', 'bartender', 'craft cocktail', 'signature cocktail'], field: 'cocktail', score: 3 },
  { keywords: ['spirit collection', 'spirits', 'whiskey', 'gin', 'rum', 'bourbon'], field: 'cocktail', score: 2 },
  { keywords: ['bar', 'drinks menu', 'happy hour', 'nightcap', 'late night'], field: 'cocktail', score: 2 },
  { keywords: ['wine', 'beer', 'natural wine', 'craft beer'], field: 'cocktail', score: 1 },

  // Date night
  { keywords: ['romantic', 'intimate', 'date night', 'candle', 'ambiance', 'mood lighting'], field: 'dateNight', score: 3 },
  { keywords: ['aesthetic', 'beautiful', 'instagrammable', 'stunning interior'], field: 'dateNight', score: 2 },
  { keywords: ['cozy', 'warm', 'welcoming', 'charming'], field: 'dateNight', score: 1 },
]

// ─── Category Hints ───────────────────────────────────────────────────────────

const CATEGORY_BASE_SCORES: Record<string, Partial<ScoreHints>> = {
  'cafe':       { coffeeHopping: 2, reading: 1, working: 1 },
  'coffee':     { coffeeHopping: 3, reading: 1, working: 1 },
  'restaurant': { lunch: 2, dinner: 2, brunch: 1 },
  'bar':        { cocktail: 3, casual: 2 },
  'bistro':     { lunch: 2, dinner: 2, brunch: 1 },
  'brunch':     { brunch: 3, breakfast: 2 },
  'bakery':     { breakfast: 2, brunch: 1 },
  'roastery':   { coffeeHopping: 3 },
}

// ─── Normalizer ───────────────────────────────────────────────────────────────

function generateId(name: string, sourceUrl: string): string {
  return createHash('sha256').update(`${name}::${sourceUrl}`).digest('hex').slice(0, 12)
}

function enrichScoreHints(raw: RawVenue): ScoreHints {
  const hints: ScoreHints = {}
  const text = [raw.description ?? '', ...(raw.features ?? [])].join(' ').toLowerCase()

  // Apply category base scores
  for (const cat of raw.category ?? []) {
    const base = CATEGORY_BASE_SCORES[cat.toLowerCase()]
    if (base) {
      for (const [key, val] of Object.entries(base)) {
        const k = key as keyof ScoreHints
        hints[k] = (hints[k] ?? 0) + val
      }
    }
  }

  // Apply rule-based enrichment
  for (const rule of ENRICHMENT_RULES) {
    for (const kw of rule.keywords) {
      if (text.includes(kw)) {
        hints[rule.field] = (hints[rule.field] ?? 0) + rule.score
        break // only score once per rule
      }
    }
  }

  return hints
}

function normalizePriceLevel(price?: string | number): number | undefined {
  if (price === undefined || price === null) return undefined
  if (typeof price === 'number') return Math.min(4, Math.max(1, price))
  const p = price.toLowerCase()
  if (p.includes('rp 25') || p.includes('< 50') || p.includes('budget')) return 1
  if (p.includes('50-100') || p.includes('mid')) return 2
  if (p.includes('100-200') || p.includes('upscale')) return 3
  if (p.includes('> 200') || p.includes('fine') || p.includes('premium')) return 4
  // Count IDR symbols
  const rpCount = (p.match(/rp/g) ?? []).length
  if (rpCount >= 3) return 3
  if (rpCount >= 2) return 2
  return 2 // default mid
}

/**
 * Normalize a raw venue into a full Venue with enriched scores.
 */
export function normalizeVenue(raw: RawVenue): Venue {
  return {
    id: generateId(raw.name, raw.sourceUrl),
    name: raw.name,
    category: raw.category ?? [],
    area: raw.area ?? [],
    features: raw.features ?? [],
    description: raw.description ?? '',
    address: raw.address ?? '',
    openingHours: raw.openingHours ?? [],
    sourceUrl: raw.sourceUrl,
    priceLevel: normalizePriceLevel(raw.priceLevel),
    scoreHints: enrichScoreHints(raw),
  }
}

/**
 * Normalize a batch of raw venues.
 */
export function normalizeVenues(rawVenues: RawVenue[]): Venue[] {
  return rawVenues.map(normalizeVenue)
}
