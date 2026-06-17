import axios from 'axios'
import * as cheerio from 'cheerio'
import pLimit from 'p-limit'
import pRetry from 'p-retry'
import type { DatasetProvider, RawVenue } from '../types/index.js'

const BASE_URL = 'https://manual.co.id'
const DIRECTORY_URL = `${BASE_URL}/directory/`
const CONCURRENCY = 3
const REQUEST_DELAY_MS = 1200

const axiosInstance = axios.create({
  timeout: 15000,
  headers: {
    'User-Agent': 'Mozilla/5.0 (compatible; ManualPlanner/1.0)',
    'Accept': 'text/html,application/xhtml+xml',
    'Accept-Language': 'en-US,en;q=0.9',
  },
})

async function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function fetchPage(url: string): Promise<string> {
  return pRetry(
    async () => {
      const resp = await axiosInstance.get<string>(url)
      return resp.data
    },
    {
      retries: 3,
      minTimeout: 2000,
      onFailedAttempt: (err) => {
        console.warn(`  Retry ${err.attemptNumber}/3 for ${url}: ${err.message}`)
      },
    }
  )
}

// ─── Directory Page Parser ────────────────────────────────────────────────────

export function parseDirectoryPage(html: string): string[] {
  const $ = cheerio.load(html)
  const links: string[] = []

  // Manual.co.id directory uses article cards linking to individual venue pages
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href') ?? ''
    // Match venue detail pages: /directory/venue-name/ pattern
    if (
      href.includes('/directory/') &&
      href !== '/directory/' &&
      !href.includes('?') &&
      !href.includes('#') &&
      href.split('/').filter(Boolean).length >= 2
    ) {
      const fullUrl = href.startsWith('http') ? href : `${BASE_URL}${href}`
      if (!links.includes(fullUrl)) {
        links.push(fullUrl)
      }
    }
  })

  return links
}

// ─── Venue Page Parser ────────────────────────────────────────────────────────

export function parseVenuePage(html: string, sourceUrl: string): RawVenue | null {
  const $ = cheerio.load(html)

  // Extract name from multiple possible selectors
  const name =
    $('h1.venue-title, h1.entry-title, h1.place-title, h1').first().text().trim() ||
    $('meta[property="og:title"]').attr('content')?.trim() ||
    ''

  if (!name) return null

  // Description
  const description =
    $('.venue-description, .entry-content p, .place-description, .about-venue')
      .first()
      .text()
      .trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    ''

  // Address
  const address =
    $('.venue-address, .address, [class*="address"]').first().text().trim() ||
    $('address').first().text().trim() ||
    ''

  // Categories / tags
  const category: string[] = []
  $('.venue-category, .category, .tag, [class*="tag"], [class*="category"]').each((_, el) => {
    const text = $(el).text().trim()
    if (text && text.length < 50) category.push(text)
  })

  // Area
  const area: string[] = []
  $('.venue-area, .area, .location, [class*="area"], [class*="location"]').each((_, el) => {
    const text = $(el).text().trim()
    if (text && text.length < 80) area.push(text)
  })

  // Features
  const features: string[] = []
  $('.venue-features li, .features li, .amenities li, [class*="feature"] li').each((_, el) => {
    const text = $(el).text().trim()
    if (text) features.push(text)
  })

  // Opening hours
  const openingHours: string[] = []
  $('.venue-hours, .opening-hours, .hours, [class*="hours"]').each((_, el) => {
    const text = $(el).text().trim()
    if (text) openingHours.push(text)
  })

  // Price
  const priceText =
    $('.venue-price, .price, [class*="price"]').first().text().trim() || undefined

  return {
    name,
    description,
    address,
    category: category.length > 0 ? category : inferCategoryFromUrl(sourceUrl),
    area: area.length > 0 ? area : [],
    features,
    openingHours,
    sourceUrl,
    priceLevel: priceText ? (priceText.match(/rp/gi) ?? []).length || undefined : undefined,
  }
}

function inferCategoryFromUrl(url: string): string[] {
  if (url.includes('coffee') || url.includes('cafe') || url.includes('kopi')) return ['Cafe']
  if (url.includes('bar') || url.includes('cocktail')) return ['Bar']
  if (url.includes('restaurant') || url.includes('bistro')) return ['Restaurant']
  return []
}

// ─── Pagination ───────────────────────────────────────────────────────────────

export async function discoverVenueUrls(onProgress?: (count: number) => void): Promise<string[]> {
  const allUrls: string[] = []
  let page = 1
  let hasMore = true

  while (hasMore) {
    const url = page === 1 ? DIRECTORY_URL : `${DIRECTORY_URL}page/${page}/`

    try {
      const html = await fetchPage(url)
      const urls = parseDirectoryPage(html)

      if (urls.length === 0) {
        hasMore = false
        break
      }

      const newUrls = urls.filter(u => !allUrls.includes(u))
      allUrls.push(...newUrls)

      onProgress?.(allUrls.length)

      if (newUrls.length < 3) {
        // Likely reached end of new content
        hasMore = false
      } else {
        page++
        await delay(REQUEST_DELAY_MS)
      }
    } catch (err) {
      console.warn(`  Failed to fetch directory page ${page}: ${(err as Error).message}`)
      hasMore = false
    }
  }

  return allUrls
}

// ─── Provider Implementation ──────────────────────────────────────────────────

export class ManualProvider implements DatasetProvider {
  name = 'ManualProvider'

  async fetchVenues(onProgress?: (fetched: number, total: number) => void): Promise<RawVenue[]> {
    console.log('  Discovering venue URLs from manual.co.id/directory...')
    const urls = await discoverVenueUrls()
    console.log(`  Found ${urls.length} venue URLs`)

    const limit = pLimit(CONCURRENCY)
    const venues: RawVenue[] = []
    let fetched = 0

    const tasks = urls.map(url =>
      limit(async () => {
        try {
          await delay(REQUEST_DELAY_MS / CONCURRENCY)
          const html = await fetchPage(url)
          const venue = parseVenuePage(html, url)
          if (venue) {
            venues.push(venue)
          }
        } catch (err) {
          console.warn(`  Skipping ${url}: ${(err as Error).message}`)
        } finally {
          fetched++
          onProgress?.(fetched, urls.length)
        }
      })
    )

    await Promise.all(tasks)
    return venues
  }
}

// ─── Alternative: Google Places Provider stub ─────────────────────────────────

export class GooglePlacesProvider implements DatasetProvider {
  name = 'GooglePlacesProvider'

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async fetchVenues(_query?: string): Promise<RawVenue[]> {
    throw new Error('GooglePlacesProvider: API key required. Set GOOGLE_PLACES_API_KEY env var.')
  }
}

// ─── Alternative: Foursquare Provider stub ───────────────────────────────────

export class FoursquareProvider implements DatasetProvider {
  name = 'FoursquareProvider'

  async fetchVenues(): Promise<RawVenue[]> {
    throw new Error('FoursquareProvider: API key required. Set FOURSQUARE_API_KEY env var.')
  }
}
