import { describe, it, expect } from 'vitest'
import { venueMapUrl, directionsUrl, estimateDistanceByArea, estimateTravelMinutes, multiStopRouteUrl } from '../src/maps/index.js'
import type { Venue } from '../src/types/index.js'

const makeVenue = (name: string, address: string, area: string[]): Venue => ({
  id: 'test',
  name,
  category: [],
  area,
  features: [],
  description: '',
  address,
  openingHours: [],
  sourceUrl: '',
  scoreHints: {},
})

describe('venueMapUrl', () => {
  it('generates Google Maps search URL', () => {
    const venue = makeVenue('Test Cafe', 'Jl. Senopati No.1, Jakarta', ['Senopati'])
    const url = venueMapUrl(venue)
    expect(url).toContain('google.com/maps/search/')
    expect(url).toContain('Senopati')
  })

  it('falls back to name if no address', () => {
    const venue = makeVenue('NoAddress Cafe', '', ['Senopati'])
    const url = venueMapUrl(venue)
    expect(url).toContain('NoAddress')
  })
})

describe('directionsUrl', () => {
  it('generates directions URL between two venues', () => {
    const from = makeVenue('From', 'Jl. A, Jakarta', ['Senopati'])
    const to = makeVenue('To', 'Jl. B, Jakarta', ['Kemang'])
    const url = directionsUrl(from, to)
    expect(url).toContain('google.com/maps/dir/')
    expect(url).toContain('origin=')
    expect(url).toContain('destination=')
  })
})

describe('estimateDistanceByArea', () => {
  it('returns low distance for same area', () => {
    expect(estimateDistanceByArea(['Senopati'], ['Senopati'])).toBe(1.5)
  })

  it('returns higher distance for different areas', () => {
    expect(estimateDistanceByArea(['Senopati'], ['Thamrin'])).toBeGreaterThan(1.5)
  })

  it('handles area overlap', () => {
    expect(estimateDistanceByArea(['Senopati', 'South Jakarta'], ['South Jakarta'])).toBe(1.5)
  })
})

describe('estimateTravelMinutes', () => {
  it('returns at least 10 minutes', () => {
    expect(estimateTravelMinutes(0.1)).toBeGreaterThanOrEqual(10)
  })

  it('scales with distance', () => {
    const short = estimateTravelMinutes(1)
    const long = estimateTravelMinutes(5)
    expect(long).toBeGreaterThan(short)
  })
})

describe('multiStopRouteUrl', () => {
  it('returns empty string for empty venues', () => {
    expect(multiStopRouteUrl([])).toBe('')
  })

  it('returns map URL for single venue', () => {
    const venue = makeVenue('Solo', 'Jl. Solo No.1', ['Senopati'])
    expect(multiStopRouteUrl([venue])).toContain('google.com/maps')
  })

  it('builds route URL for multiple venues', () => {
    const v1 = makeVenue('A', 'Jl. A', ['Senopati'])
    const v2 = makeVenue('B', 'Jl. B', ['Kemang'])
    const v3 = makeVenue('C', 'Jl. C', ['Cipete'])
    const url = multiStopRouteUrl([v1, v2, v3])
    expect(url).toContain('google.com/maps/dir/')
    expect(url).toContain('origin=')
    expect(url).toContain('destination=')
  })
})
