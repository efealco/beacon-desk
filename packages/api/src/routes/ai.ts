import {
  acceptSuggestionRoute,
  aiStatusRoute,
  aiUsageRoute,
  draftReplyRoute,
  listSuggestionsRoute,
  rejectSuggestionRoute,
  triageTicketRoute,
} from '@beacon/contracts'
import { asAiSuggestionId, asTicketId } from '@beacon/domain'
import { requireActor } from '../middleware/authenticate'
import { presentStatus, presentSuggestion, presentUsage } from '../presenters/ai'
import { createRouter } from '../router'

/** Thin handlers: validate (contracts) -> call one use case -> present. No business logic. */
export const aiRoutes = createRouter()
  .openapi(triageTicketRoute, async (c) => {
    const suggestion = await c.var.application.ai.triageTicket.execute(
      requireActor(c),
      asTicketId(c.req.valid('param').id),
    )
    return c.json(presentSuggestion(suggestion), 201)
  })
  .openapi(draftReplyRoute, async (c) => {
    const suggestion = await c.var.application.ai.draftReply.execute(
      requireActor(c),
      asTicketId(c.req.valid('param').id),
    )
    return c.json(presentSuggestion(suggestion), 201)
  })
  .openapi(listSuggestionsRoute, async (c) => {
    const suggestions = await c.var.application.ai.listSuggestions.execute(
      requireActor(c),
      asTicketId(c.req.valid('param').id),
    )
    return c.json({ items: suggestions.map(presentSuggestion) }, 200)
  })
  .openapi(acceptSuggestionRoute, async (c) => {
    const suggestion = await c.var.application.ai.acceptSuggestion.execute(requireActor(c), {
      suggestionId: asAiSuggestionId(c.req.valid('param').id),
      ...c.req.valid('json'),
    })
    return c.json(presentSuggestion(suggestion), 200)
  })
  .openapi(rejectSuggestionRoute, async (c) => {
    const suggestion = await c.var.application.ai.rejectSuggestion.execute(
      requireActor(c),
      asAiSuggestionId(c.req.valid('param').id),
    )
    return c.json(presentSuggestion(suggestion), 200)
  })
  .openapi(aiUsageRoute, async (c) => {
    const usage = await c.var.application.ai.getUsageSummary.execute(requireActor(c))
    return c.json(presentUsage(usage), 200)
  })
  .openapi(aiStatusRoute, async (c) => {
    requireActor(c)
    return c.json(presentStatus(c.var.application.ai.getStatus.execute()), 200)
  })
