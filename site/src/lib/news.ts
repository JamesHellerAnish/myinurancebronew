// The news collection, sorted and formatted once so the home strip and /news/ agree.
import { getCollection } from 'astro:content'

export const TOPIC_LABELS = {
  claims: 'Claims',
  health: 'Health',
  life: 'Life',
  motor: 'Motor',
  rules: 'Rules',
} as const

const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const full = new Intl.DateTimeFormat('en-IN', { dateStyle: 'long', timeZone: 'UTC' })

export const shortDate = (date: Date) => dayMonth.format(date)
export const longDate = (date: Date) => full.format(date)

/** Newest first, by the date on the source page. */
export async function latestNews(limit?: number) {
  const items = (await getCollection('news')).sort(
    (a, b) =>
      b.data.publishedOn.getTime() - a.data.publishedOn.getTime() || a.id.localeCompare(b.id),
  )
  return limit ? items.slice(0, limit) : items
}
