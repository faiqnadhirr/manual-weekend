import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { dirname } from 'path'
import type { Venue, History, UserProfile } from '../types/index.js'

export class Storage {
  private venuesPath: string
  private historyPath: string
  private profilePath: string

  constructor(dataDir = './data') {
    this.venuesPath = `${dataDir}/venues.json`
    this.historyPath = `${dataDir}/history.json`
    this.profilePath = `${dataDir}/profile.json`
    this.ensureDir(dataDir)
  }

  private ensureDir(dir: string): void {
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  }

  private ensureParentDir(filePath: string): void {
    const dir = dirname(filePath)
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  }

  // ─── Venues ──────────────────────────────────────────────────────────────

  readVenues(): Venue[] {
    if (!existsSync(this.venuesPath)) return []
    try {
      const raw = readFileSync(this.venuesPath, 'utf-8')
      return JSON.parse(raw) as Venue[]
    } catch {
      return []
    }
  }

  writeVenues(venues: Venue[]): void {
    this.ensureParentDir(this.venuesPath)
    writeFileSync(this.venuesPath, JSON.stringify(venues, null, 2), 'utf-8')
  }

  venuesExist(): boolean {
    return existsSync(this.venuesPath)
  }

  // ─── History ─────────────────────────────────────────────────────────────

  readHistory(): History {
    if (!existsSync(this.historyPath)) return { entries: [] }
    try {
      const raw = readFileSync(this.historyPath, 'utf-8')
      return JSON.parse(raw) as History
    } catch {
      return { entries: [] }
    }
  }

  writeHistory(history: History): void {
    this.ensureParentDir(this.historyPath)
    writeFileSync(this.historyPath, JSON.stringify(history, null, 2), 'utf-8')
  }

  // ─── Profile ─────────────────────────────────────────────────────────────

  readProfile(): UserProfile {
    if (!existsSync(this.profilePath)) return {}
    try {
      const raw = readFileSync(this.profilePath, 'utf-8')
      return JSON.parse(raw) as UserProfile
    } catch {
      return {}
    }
  }

  writeProfile(profile: UserProfile): void {
    this.ensureParentDir(this.profilePath)
    writeFileSync(this.profilePath, JSON.stringify(profile, null, 2), 'utf-8')
  }
}
