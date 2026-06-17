#!/usr/bin/env node
import { Command } from 'commander'
import chalk from 'chalk'
import ora from 'ora'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { Storage } from '../storage/index.js'
import { Planner } from '../planner/index.js'
import { ManualProvider } from '../dataset/providers.js'
import { normalizeVenues } from '../dataset/enricher.js'
import type { WeekendPlan } from '../types/index.js'

const program = new Command()

program
  .name('weekend')
  .description('Manual Weekend Planner — curated Jakarta itineraries')
  .version('1.0.0')

// ─── Scrape ───────────────────────────────────────────────────────────────────

program
  .command('scrape')
  .description('Scrape Manual Directory and build local venue dataset')
  .option('--provider <name>', 'Dataset provider (manual)', 'manual')
  .action(async () => {
    const spinner = ora('Connecting to manual.co.id/directory...').start()
    const storage = new Storage()

    try {
      const provider = new ManualProvider()

      let lastPrint = 0
      const venues = await (provider as ManualProvider).fetchVenues((fetched, total) => {
        const pct = Math.round((fetched / total) * 100)
        if (pct !== lastPrint && pct % 10 === 0) {
          spinner.text = `Fetching venues... ${fetched}/${total} (${pct}%)`
          lastPrint = pct
        }
      })

      spinner.text = 'Enriching venue data...'
      const normalized = normalizeVenues(venues)

      storage.writeVenues(normalized)
      spinner.succeed(
        chalk.green(`✓ Scraped ${normalized.length} venues → data/venues.json`)
      )
    } catch (err) {
      spinner.fail(chalk.red(`Scrape failed: ${(err as Error).message}`))
      process.exit(1)
    }
  })

// ─── Plan ─────────────────────────────────────────────────────────────────────

program
  .command('plan [input]')
  .description('Generate a weekend itinerary from an input file or stdin')
  .option('-o, --output <path>', 'Save plan to JSON file')
  .action(async (input: string | undefined, opts: { output?: string }) => {
    const planner = new Planner()

    let text: string
    if (input) {
      if (!existsSync(input)) {
        console.error(chalk.red(`Input file not found: ${input}`))
        process.exit(1)
      }
      text = readFileSync(input, 'utf-8')
    } else {
      // Read from stdin
      text = readFileSync('/dev/stdin', 'utf-8')
    }

    try {
      const plan = planner.planFromText(text)
      printPlan(plan)

      if (opts.output) {
        writeFileSync(opts.output, JSON.stringify(plan, null, 2), 'utf-8')
        console.log(chalk.dim(`\n  Saved to ${opts.output}`))
      }
    } catch (err) {
      console.error(chalk.red(`\n  Error: ${(err as Error).message}`))
      process.exit(1)
    }
  })

// ─── History ──────────────────────────────────────────────────────────────────

const historyCmd = program.command('history').description('Manage visited venues')

historyCmd
  .command('add <name>')
  .description('Mark a venue as visited')
  .action((name: string) => {
    const planner = new Planner()
    try {
      planner.addToHistory(name)
      console.log(chalk.green(`✓ Added "${name}" to history`))
    } catch (err) {
      console.error(chalk.red((err as Error).message))
      process.exit(1)
    }
  })

historyCmd
  .command('list')
  .description('List visited venues')
  .action(() => {
    const planner = new Planner()
    const history = planner.getHistory()

    if (history.entries.length === 0) {
      console.log(chalk.dim('  No history yet.'))
      return
    }

    console.log(chalk.bold('\n  Visited Venues\n'))
    for (const entry of history.entries) {
      const date = new Date(entry.visitedAt).toLocaleDateString('en-US', {
        month: 'short', day: 'numeric', year: 'numeric',
      })
      const tag = entry.addedManually ? chalk.dim(' (manual)') : ''
      console.log(`  ${chalk.cyan(entry.venueName)}${tag} — ${chalk.dim(date)}`)
    }
    console.log()
  })

historyCmd
  .command('clear')
  .description('Clear all history')
  .action(() => {
    const planner = new Planner()
    planner.clearHistory()
    console.log(chalk.green('✓ History cleared'))
  })

// ─── Profile ──────────────────────────────────────────────────────────────────

const profileCmd = program.command('profile').description('User profile management')

profileCmd
  .command('show')
  .description('Show current profile')
  .action(() => {
    const storage = new Storage()
    const profile = storage.readProfile()
    console.log(chalk.bold('\n  Profile\n'))
    console.log(JSON.stringify(profile, null, 2))
    console.log()
  })

// ─── Formatter ───────────────────────────────────────────────────────────────

function printPlan(plan: WeekendPlan): void {
  console.log()
  console.log(chalk.bold.cyan(`  ${plan.day.toUpperCase()} ITINERARY`))
  console.log(chalk.dim(`  Generated: ${new Date(plan.generatedAt).toLocaleString()}`))
  console.log(chalk.dim(`  Total distance: ~${plan.totalDistanceKm}km`))
  console.log()

  for (const item of plan.blocks) {
    // Travel info
    if (item.travelFromPrevious) {
      const t = item.travelFromPrevious
      console.log(
        chalk.dim(`  ── ~${t.distanceKm}km · ~${t.estimatedMinutes} min ──`)
      )
      console.log(chalk.dim(`     ${t.mapsDirectionsUrl}`))
      console.log()
    }

    // Time + block type
    const timeStr = chalk.bold.yellow(item.scheduledTime)
    const blockLabel = chalk.bold.white(item.block.label)
    console.log(`  ${timeStr}  ${blockLabel}`)

    // Venue name
    console.log(`         ${chalk.bold.green(item.venue.name)}`)

    // Area
    if (item.venue.area.length > 0) {
      console.log(`         ${chalk.dim(item.venue.area.join(', '))}`)
    }

    // Reasoning
    if (item.reasoning) {
      console.log(`         ${chalk.dim('→ ' + item.reasoning)}`)
    }

    // Maps link
    console.log(`         ${chalk.blue(item.mapsUrl)}`)
    console.log()
  }

  if (plan.blocks.length > 0) {
    const allVenues = plan.blocks.map(b => b.venue)
    const routeVenues = allVenues.map(v => encodeURIComponent(v.address || v.name)).join('|')
    const firstAddr = encodeURIComponent(allVenues[0]!.address || allVenues[0]!.name)
    const lastAddr = encodeURIComponent(allVenues[allVenues.length - 1]!.address || allVenues[allVenues.length - 1]!.name)
    const fullRoute = `https://www.google.com/maps/dir/?api=1&origin=${firstAddr}&destination=${lastAddr}&waypoints=${routeVenues}`

    console.log(chalk.dim('  ─────────────────────────────────'))
    console.log(chalk.dim('  Full route:'))
    console.log(chalk.blue(`  ${fullRoute}`))
    console.log()
  }
}

program.parse()
