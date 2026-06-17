import { describe, it, expect } from 'vitest'
import { normalizeVenue, normalizeVenues } from '../src/dataset/enricher.js'
import { parseDirectoryPage, parseVenuePage } from '../src/dataset/providers.js'
import type { RawVenue } from '../src/types/index.js'

describe('normalizeVenue', () => {
  it('generates stable id', () => {
    const raw: RawVenue = {
      name: 'Test Cafe',
      sourceUrl: 'https://manual.co.id/directory/test-cafe/',
    }
    const v1 = normalizeVenue(raw)
    const v2 = normalizeVenue(raw)
    expect(v1.id).toBe(v2.id)
  })

  it('enriches working score from description', () => {
    const raw: RawVenue = {
      name: 'Laptop Cafe',
      sourceUrl: 'https://manual.co.id/directory/laptop-cafe/',
      description: 'A cozy work from cafe spot with fast wifi and power outlets.',
      category: ['Cafe'],
    }
    const venue = normalizeVenue(raw)
    expect(venue.scoreHints.working).toBeGreaterThan(0)
  })

  it('enriches reading score', () => {
    const raw: RawVenue = {
      name: 'Book Cafe',
      sourceUrl: 'https://manual.co.id/directory/book-cafe/',
      description: 'A calm and quiet cafe with bookshelves. Perfect for reading.',
    }
    const venue = normalizeVenue(raw)
    expect(venue.scoreHints.reading).toBeGreaterThan(0)
  })

  it('enriches cocktail score', () => {
    const raw: RawVenue = {
      name: 'Cocktail Lounge',
      sourceUrl: 'https://manual.co.id/directory/cocktail-lounge/',
      description: 'Known for craft cocktail programs and a wide spirit collection.',
      category: ['Bar'],
    }
    const venue = normalizeVenue(raw)
    expect(venue.scoreHints.cocktail).toBeGreaterThan(2)
  })

  it('enriches brunch score from category', () => {
    const raw: RawVenue = {
      name: 'Sunday Brunch',
      sourceUrl: 'https://manual.co.id/directory/sunday-brunch/',
      category: ['Brunch', 'Cafe'],
    }
    const venue = normalizeVenue(raw)
    expect(venue.scoreHints.brunch).toBeGreaterThan(0)
  })

  it('returns empty arrays for missing fields', () => {
    const raw: RawVenue = {
      name: 'Minimal Venue',
      sourceUrl: 'https://manual.co.id/directory/minimal/',
    }
    const venue = normalizeVenue(raw)
    expect(venue.category).toEqual([])
    expect(venue.area).toEqual([])
    expect(venue.features).toEqual([])
    expect(venue.openingHours).toEqual([])
  })
})

describe('normalizeVenues', () => {
  it('normalizes a batch', () => {
    const raws: RawVenue[] = [
      { name: 'A', sourceUrl: 'https://manual.co.id/directory/a/' },
      { name: 'B', sourceUrl: 'https://manual.co.id/directory/b/' },
    ]
    const venues = normalizeVenues(raws)
    expect(venues).toHaveLength(2)
    expect(venues[0]!.name).toBe('A')
    expect(venues[1]!.name).toBe('B')
  })

  it('generates unique ids per venue', () => {
    const raws: RawVenue[] = [
      { name: 'A', sourceUrl: 'https://manual.co.id/directory/a/' },
      { name: 'B', sourceUrl: 'https://manual.co.id/directory/b/' },
    ]
    const venues = normalizeVenues(raws)
    expect(venues[0]!.id).not.toBe(venues[1]!.id)
  })
})

describe('parseDirectoryPage', () => {
  it('extracts venue links from HTML', () => {
    const html = `
      <html><body>
        <a href="/directory/venue-one/">Venue One</a>
        <a href="/directory/venue-two/">Venue Two</a>
        <a href="/about/">About</a>
        <a href="/directory/">Directory</a>
      </body></html>
    `
    const links = parseDirectoryPage(html)
    expect(links).toContain('https://manual.co.id/directory/venue-one/')
    expect(links).toContain('https://manual.co.id/directory/venue-two/')
    expect(links).not.toContain('https://manual.co.id/about/')
    expect(links).not.toContain('https://manual.co.id/directory/')
  })

  it('deduplicates links', () => {
    const html = `
      <html><body>
        <a href="/directory/venue-one/">First</a>
        <a href="/directory/venue-one/">Second</a>
      </body></html>
    `
    const links = parseDirectoryPage(html)
    const dupes = links.filter(l => l.includes('venue-one'))
    expect(dupes).toHaveLength(1)
  })

  it('handles absolute links', () => {
    const html = `
      <html><body>
        <a href="https://manual.co.id/directory/venue-abs/">Absolute</a>
      </body></html>
    `
    const links = parseDirectoryPage(html)
    expect(links).toContain('https://manual.co.id/directory/venue-abs/')
  })
})

describe('parseVenuePage', () => {
  it('extracts venue name from h1', () => {
    const html = `
      <html><body>
        <h1>Anomali Coffee</h1>
        <div class="venue-description">Great coffee shop.</div>
      </body></html>
    `
    const venue = parseVenuePage(html, 'https://manual.co.id/directory/anomali/')
    expect(venue).not.toBeNull()
    expect(venue!.name).toBe('Anomali Coffee')
  })

  it('returns null if no name found', () => {
    const html = '<html><body><p>No title here.</p></body></html>'
    const venue = parseVenuePage(html, 'https://manual.co.id/directory/empty/')
    expect(venue).toBeNull()
  })

  it('falls back to og:title', () => {
    const html = `
      <html>
        <head>
          <meta property="og:title" content="OG Venue Name" />
        </head>
        <body></body>
      </html>
    `
    const venue = parseVenuePage(html, 'https://manual.co.id/directory/og-test/')
    expect(venue).not.toBeNull()
    expect(venue!.name).toBe('OG Venue Name')
  })
})
