import { z } from 'zod'
import { TICKET_CATEGORIES, TICKET_PRIORITIES, TICKET_SENTIMENTS } from '@beacon/domain'

/** Structured triage output. The model must fill every field with a value from these enums. */
export const TriageOutputSchema = z.object({
  category: z.enum(TICKET_CATEGORIES),
  suggestedPriority: z.enum(TICKET_PRIORITIES),
  sentiment: z.enum(TICKET_SENTIMENTS),
  summary: z.string().min(1).max(300),
})

/** Structured reply output. Citations are checked against the provided articles afterwards. */
export const ReplyOutputSchema = z.object({
  body: z.string().min(1).max(4_000),
  citations: z.array(z.object({ articleId: z.string().min(1), title: z.string() })).max(10),
})

export type TriageOutput = z.infer<typeof TriageOutputSchema>
export type ReplyOutput = z.infer<typeof ReplyOutputSchema>
