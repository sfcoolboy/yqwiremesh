export const COUNTRY_OPTIONS: string[] = [
  'Australia', 'Bangladesh', 'Brazil', 'Cambodia', 'Canada', 'Chile', 'Colombia',
  'Egypt', 'France', 'Germany', 'India', 'Indonesia', 'Italy', 'Japan', 'Kuwait',
  'Latvia', 'Malaysia', 'Mexico', 'Myanmar', 'Netherlands', 'New Zealand', 'Nigeria',
  'Pakistan', 'Peru', 'Philippines', 'Poland', 'Qatar', 'Romania', 'Russia',
  'Saudi Arabia', 'Singapore', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka',
  'Sweden', 'Thailand', 'Turkey', 'United Arab Emirates', 'United Kingdom',
  'United States', 'Vietnam', 'Other'
]

export const COUNTRY_OPTIONS_KEY = 'global.inquiry.country.options'
export const COUNTRY_PLACEHOLDER_KEY = 'global.inquiry.country.ph'
export const COUNTRY_PLACEHOLDER_DEFAULT = 'Country (optional)'
export const COUNTRY_MAX_OPTIONS = 200
export const COUNTRY_MAX_LENGTH = 60

export function parseCountryOptions(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [...COUNTRY_OPTIONS]
  const seen = new Set<string>()
  const items: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    const value = line.trim()
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push(value)
    if (items.length >= COUNTRY_MAX_OPTIONS) break
  }
  return items.length ? items : [...COUNTRY_OPTIONS]
}

export function serializeCountryOptions(list: string[]): string {
  const seen = new Set<string>()
  const items: string[] = []
  for (const raw of list) {
    const value = (raw || '').trim()
    if (!value) continue
    const key = value.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    items.push(value.slice(0, COUNTRY_MAX_LENGTH))
    if (items.length >= COUNTRY_MAX_OPTIONS) break
  }
  return items.join('\n')
}
