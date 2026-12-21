import type { IdGenerator } from '../ports/id-generator'

export const randomIdGenerator: IdGenerator = { next: () => crypto.randomUUID() }
