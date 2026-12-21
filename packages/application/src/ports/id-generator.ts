export interface IdGenerator {
  /** Returns a new globally unique id (UUID). */
  next(): string
}
