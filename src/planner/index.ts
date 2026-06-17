import { readFileSync } from 'fs'
import { Storage } from '../storage/index.js'
import { parseInput } from '../parser/index.js'
import { buildPlan } from '../recommender/index.js'
import type { WeekendPlan, History } from '../types/index.js'

export class Planner {
  private storage: Storage

  constructor(storage?: Storage) {
    this.storage = storage ?? new Storage()
  }

  planFromFile(inputPath: string): WeekendPlan {
    const raw = readFileSync(inputPath, 'utf-8')
    return this.planFromText(raw)
  }

  planFromText(text: string): WeekendPlan {
    const venues = this.storage.readVenues()
    if (venues.length === 0) {
      throw new Error(
        'No venues found. Run `weekend scrape` first to populate the dataset.'
      )
    }

    const history = this.storage.readHistory()
    const { day, blocks } = parseInput(text)

    const plan = buildPlan(day, blocks, venues, history)
    return plan
  }

  getHistory(): History {
    return this.storage.readHistory()
  }

  addToHistory(venueName: string): void {
    const venues = this.storage.readVenues()
    const venue = venues.find(v => v.name.toLowerCase() === venueName.toLowerCase())

    if (!venue) {
      throw new Error(`Venue not found: "${venueName}". Check spelling or run scrape to refresh.`)
    }

    const history = this.storage.readHistory()
    history.entries.push({
      venueId: venue.id,
      venueName: venue.name,
      visitedAt: new Date().toISOString(),
      addedManually: true,
    })
    this.storage.writeHistory(history)
  }

  clearHistory(): void {
    this.storage.writeHistory({ entries: [] })
  }
}
