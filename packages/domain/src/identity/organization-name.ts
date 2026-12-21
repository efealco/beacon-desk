import { requireText } from '../shared/text'

export const ORGANIZATION_NAME = { min: 2, max: 80 } as const

const SLUG_MAX_LENGTH = 60
const FALLBACK_SLUG = 'workspace'

/** Trims and validates an organization (workspace) name. */
export const normalizeOrganizationName = (name: string): string =>
  requireText(name, {
    field: 'organizationName',
    code: 'organization.invalid_name',
    ...ORGANIZATION_NAME,
  })

/**
 * Derives a URL-safe handle from a name: "Lumen Labs" -> "lumen-labs". Accents are
 * folded to ASCII. Uniqueness is not checked here; the use case appends a suffix on collision.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '')
  return slug || FALLBACK_SLUG
}
