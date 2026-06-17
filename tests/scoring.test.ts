import { describe, it, expect } from 'vitest'
import { scoreVenue, filterCandidates, rankVenues } from '../src/scoring/index.js'
import type { Venue, PlanBlock, History } from '../src/types/index.js'

const mockHistory: History = { entries: [] }

const coffeeVenue: Venue = {
  id: 'abc123',
  name: 'Test Coffee',
  category: ['Cafe', 'Coffee'],
  area: ['Senopati', 'South Jakarta'],
  features: ['specialty coffee', 'quiet', 'wifi'],
  description: 'A quiet cafe great for reading and working with specialty coffee.',
  address: 'Jl. Senopati No.1',
  openingHours: ['Mon-Sun 07:00-22:00'],
  sourceUrl: 'https://manual.co.id/directory/test-coffee/',
  priceLevel: 2,
  scoreHints: {
    reading: 6,
    working: 5,
    coffeeHopping: 5,
    breakfast: 1,
  },
}

const barVenue: Venue = {
  id: 'def456',
  name: 'Test Bar',
  category: ['Bar', 'Cocktail Bar'],
  area: ['Kemang', 'South Jakarta'],
  features: ['craft cocktails', 'spirit collection'],
  description: 'An intimate cocktail bar with signature cocktails and candlelight.',
  address: 'Jl. Kemang No.1',
  openingHours: ['Tue-Sun 18:00-02:00'],
  sourceUrl: 'https://manual.co.id/directory/test-bar/',
  priceLevel: 3,
  scoreHints: {
    cocktail: 8,
    dateNight: 7,
  },
}

const restaurantVenue: Venue = {
  id: 'ghi789',
  name: 'Test Restaurant',
  category: ['Restaurant'],
  area: ['Cipete', 'South Jakarta'],
  features: ['dinner menu', 'wine list'],
  description: 'A bistro with a solid dinner menu and lunch specials.',
  address: 'Jl. Cipete No.1',
  openingHours: ['Mon-Sun 11:00-23:00'],
  sourceUrl: 'https://manual.co.id/directory/test-restaurant/',
  priceLevel: 3,
  scoreHints: {
    lunch: 5,
    dinner: 6,
  },
}

describe('scoreVenue', () => {
  it('scores reading-coffee block higher for coffee venue', () => {
    const block: PlanBlock = {
      label: 'Coffee and reading',
      activityType: 'reading-coffee',
      time: '10:00',
      duration: 90,
    }

    const scored = scoreVenue(coffeeVenue, block, mockHistory)
    expect(scored.total).toBeGreaterThan(5)
    expect(scored.matchScore).toBeGreaterThan(0)
  })

  it('scores cocktail-bar block higher for bar venue', () => {
    const block: PlanBlock = {
      label: 'Cocktail bar',
      activityType: 'cocktail-bar',
      time: '21:00',
      duration: 90,
    }

    const barScore = scoreVenue(barVenue, block, mockHistory)
    const coffeeScore = scoreVenue(coffeeVenue, block, mockHistory)

    expect(barScore.total).toBeGreaterThan(coffeeScore.total)
  })

  it('applies history penalty for visited venues', () => {
    const block: PlanBlock = {
      label: 'Coffee',
      activityType: 'coffee',
      time: '10:00',
    }

    const historyWithVisit: History = {
      entries: [{
        venueId: coffeeVenue.id,
        venueName: coffeeVenue.name,
        visitedAt: new Date().toISOString(),
      }],
    }

    const freshScore = scoreVenue(coffeeVenue, block, mockHistory)
    const visitedScore = scoreVenue(coffeeVenue, block, historyWithVisit)

    expect(visitedScore.noveltyScore).toBeLessThan(freshScore.noveltyScore)
  })

  it('applies distance penalty for different area', () => {
    const block: PlanBlock = {
      label: 'Coffee',
      activityType: 'coffee',
      time: '10:00',
    }

    const sameAreaVenue: Venue = { ...coffeeVenue, id: 'same', area: ['Senopati'] }
    const diffAreaVenue: Venue = { ...coffeeVenue, id: 'diff', area: ['Thamrin', 'Central Jakarta'] }
    const previous: Venue = { ...coffeeVenue, area: ['Senopati'] }

    const sameScore = scoreVenue(sameAreaVenue, block, mockHistory, previous)
    const diffScore = scoreVenue(diffAreaVenue, block, mockHistory, previous)

    expect(sameScore.distancePenalty).toBe(0)
    expect(diffScore.distancePenalty).toBeGreaterThan(0)
  })

  it('generates reasoning', () => {
    const block: PlanBlock = {
      label: 'Coffee and reading',
      activityType: 'reading-coffee',
      time: '10:00',
    }
    const scored = scoreVenue(coffeeVenue, block, mockHistory)
    expect(scored.reasoning.length).toBeGreaterThan(0)
  })
})

describe('filterCandidates', () => {
  const venues = [coffeeVenue, barVenue, restaurantVenue]

  it('filters to bars for cocktail-bar block', () => {
    const block: PlanBlock = { label: 'Cocktail bar', activityType: 'cocktail-bar', time: '21:00' }
    const filtered = filterCandidates(venues, block)
    expect(filtered).toContain(barVenue)
    // Restaurants may also pass through if filter yields too few
  })

  it('returns all venues for coffee blocks', () => {
    const block: PlanBlock = { label: 'Coffee', activityType: 'coffee', time: '10:00' }
    const filtered = filterCandidates(venues, block)
    expect(filtered.length).toBeGreaterThan(0)
  })
})

describe('rankVenues', () => {
  const venues = [coffeeVenue, barVenue, restaurantVenue]

  it('returns top N results', () => {
    const block: PlanBlock = { label: 'Lunch', activityType: 'lunch', time: '13:00' }
    const ranked = rankVenues(venues, block, mockHistory, undefined, 2)
    expect(ranked.length).toBeLessThanOrEqual(2)
  })

  it('sorts by total score descending', () => {
    const block: PlanBlock = { label: 'Dinner', activityType: 'dinner', time: '19:00' }
    const ranked = rankVenues(venues, block, mockHistory)

    for (let i = 1; i < ranked.length; i++) {
      expect(ranked[i - 1]!.total).toBeGreaterThanOrEqual(ranked[i]!.total)
    }
  })
})
