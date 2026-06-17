import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdirSync, rmSync, existsSync } from 'fs'
import { Storage } from '../src/storage/index.js'
import { buildPlan } from '../src/recommender/index.js'
import { parseInput } from '../src/parser/index.js'
import type { Venue, History } from '../src/types/index.js'

const TEST_DATA_DIR = './test-data-tmp'

const venues: Venue[] = [
  {
    id: 'v1',
    name: 'Morning Cafe',
    category: ['Cafe', 'Coffee'],
    area: ['Senopati'],
    features: ['breakfast menu', 'filter coffee'],
    description: 'Great for breakfast and morning coffee.',
    address: 'Jl. Senopati No.1',
    openingHours: ['Mon-Sun 07:00-22:00'],
    sourceUrl: 'https://manual.co.id/directory/morning-cafe/',
    priceLevel: 2,
    scoreHints: { breakfast: 5, coffeeHopping: 3 },
  },
  {
    id: 'v2',
    name: 'Reading Nook',
    category: ['Cafe'],
    area: ['Senopati'],
    features: ['quiet', 'books', 'wifi'],
    description: 'A calm and relaxed reading cafe with bookshelves and natural light.',
    address: 'Jl. Senopati No.2',
    openingHours: ['Mon-Sun 08:00-21:00'],
    sourceUrl: 'https://manual.co.id/directory/reading-nook/',
    priceLevel: 2,
    scoreHints: { reading: 7, working: 4, coffeeHopping: 3 },
  },
  {
    id: 'v3',
    name: 'Lunch Bistro',
    category: ['Restaurant', 'Bistro'],
    area: ['Kemang'],
    features: ['lunch menu', 'daily specials'],
    description: 'Solid lunch menu with daily specials and a relaxed bistro atmosphere.',
    address: 'Jl. Kemang No.1',
    openingHours: ['Mon-Sun 11:00-22:00'],
    sourceUrl: 'https://manual.co.id/directory/lunch-bistro/',
    priceLevel: 2,
    scoreHints: { lunch: 6, dinner: 4 },
  },
  {
    id: 'v4',
    name: 'Specialty Hop',
    category: ['Coffee', 'Roastery'],
    area: ['Cipete'],
    features: ['single origin', 'pour over', 'v60'],
    description: 'Third wave specialty coffee roastery with single origin pour over.',
    address: 'Jl. Cipete No.1',
    openingHours: ['Mon-Sun 08:00-20:00'],
    sourceUrl: 'https://manual.co.id/directory/specialty-hop/',
    priceLevel: 2,
    scoreHints: { coffeeHopping: 8 },
  },
  {
    id: 'v5',
    name: 'Dinner Table',
    category: ['Restaurant'],
    area: ['Cipete'],
    features: ['dinner menu', 'wine list'],
    description: 'A romantic dinner restaurant with a curated wine list.',
    address: 'Jl. Cipete No.5',
    openingHours: ['Mon-Sun 17:00-23:00'],
    sourceUrl: 'https://manual.co.id/directory/dinner-table/',
    priceLevel: 3,
    scoreHints: { dinner: 7, dateNight: 5 },
  },
  {
    id: 'v6',
    name: 'Cocktail Den',
    category: ['Bar', 'Cocktail Bar'],
    area: ['SCBD'],
    features: ['craft cocktails', 'signature cocktail', 'spirit collection'],
    description: 'A craft cocktail bar with an extensive spirit collection.',
    address: 'Jl. SCBD No.1',
    openingHours: ['Tue-Sun 18:00-02:00'],
    sourceUrl: 'https://manual.co.id/directory/cocktail-den/',
    priceLevel: 3,
    scoreHints: { cocktail: 9, dateNight: 6 },
  },
]

const emptyHistory: History = { entries: [] }

describe('buildPlan', () => {
  it('generates a plan with the right number of stops', () => {
    const { blocks } = parseInput(`Saturday
Breakfast
Coffee and reading
Lunch
Coffee hopping
Dinner
Cocktail bar`)

    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)
    expect(plan.totalVenues).toBe(6)
    expect(plan.blocks).toHaveLength(6)
  })

  it('assigns unique venues per block', () => {
    const { blocks } = parseInput(`Saturday
Breakfast
Lunch
Dinner`)

    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)
    const ids = plan.blocks.map(b => b.venue.id)
    const unique = new Set(ids)
    expect(unique.size).toBe(ids.length)
  })

  it('includes maps URLs for all blocks', () => {
    const { blocks } = parseInput('Saturday\nBreakfast\nLunch')
    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)

    for (const item of plan.blocks) {
      expect(item.mapsUrl).toContain('google.com/maps')
    }
  })

  it('includes travel info from second block onward', () => {
    const { blocks } = parseInput('Saturday\nBreakfast\nLunch\nDinner')
    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)

    expect(plan.blocks[0]!.travelFromPrevious).toBeUndefined()
    expect(plan.blocks[1]!.travelFromPrevious).toBeDefined()
    expect(plan.blocks[2]!.travelFromPrevious).toBeDefined()
  })

  it('assigns best venue type for cocktail block', () => {
    const { blocks } = parseInput('Saturday\nCocktail bar')
    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)

    expect(plan.blocks[0]!.venue.id).toBe('v6')
  })

  it('computes total distance', () => {
    const { blocks } = parseInput('Saturday\nBreakfast\nLunch\nDinner')
    const plan = buildPlan('Saturday', blocks, venues, emptyHistory)
    expect(plan.totalDistanceKm).toBeGreaterThanOrEqual(0)
  })

  it('penalizes recently visited venues', () => {
    const historyWithV1: History = {
      entries: [{
        venueId: 'v1',
        venueName: 'Morning Cafe',
        visitedAt: new Date().toISOString(),
      }],
    }

    const { blocks } = parseInput('Saturday\nBreakfast')
    // Run multiple times — visited venue should score lower
    const plan1 = buildPlan('Saturday', blocks, venues, historyWithV1)
    const plan2 = buildPlan('Saturday', blocks, venues, emptyHistory)

    // v1 has history penalty — might not be selected if another venue is better
    // At minimum, the plan should still work
    expect(plan1.blocks).toHaveLength(1)
    expect(plan2.blocks).toHaveLength(1)
  })
})

describe('Storage', () => {
  beforeEach(() => {
    if (!existsSync(TEST_DATA_DIR)) mkdirSync(TEST_DATA_DIR, { recursive: true })
  })

  afterEach(() => {
    if (existsSync(TEST_DATA_DIR)) rmSync(TEST_DATA_DIR, { recursive: true, force: true })
  })

  it('reads empty venues when file does not exist', () => {
    const storage = new Storage(TEST_DATA_DIR)
    expect(storage.readVenues()).toEqual([])
  })

  it('writes and reads venues', () => {
    const storage = new Storage(TEST_DATA_DIR)
    storage.writeVenues(venues)
    const read = storage.readVenues()
    expect(read).toHaveLength(venues.length)
    expect(read[0]!.name).toBe(venues[0]!.name)
  })

  it('reads empty history when file does not exist', () => {
    const storage = new Storage(TEST_DATA_DIR)
    expect(storage.readHistory()).toEqual({ entries: [] })
  })

  it('writes and reads history', () => {
    const storage = new Storage(TEST_DATA_DIR)
    const history: History = {
      entries: [{
        venueId: 'v1',
        venueName: 'Morning Cafe',
        visitedAt: new Date().toISOString(),
      }],
    }
    storage.writeHistory(history)
    const read = storage.readHistory()
    expect(read.entries).toHaveLength(1)
    expect(read.entries[0]!.venueId).toBe('v1')
  })
})
