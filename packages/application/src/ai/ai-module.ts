import type { ApplicationDependencies } from '../dependencies'
import { DraftReply } from './draft-reply'
import { AcceptSuggestion, RejectSuggestion } from './decide-suggestion'
import { ListSuggestions } from './list-suggestions'
import { TriageTicket } from './triage-ticket'
import { GetAiStatus, GetUsageSummary } from './usage-and-status'

export const createAiModule = (deps: ApplicationDependencies) => ({
  triageTicket: new TriageTicket(deps),
  draftReply: new DraftReply(deps),
  listSuggestions: new ListSuggestions(deps),
  acceptSuggestion: new AcceptSuggestion(deps),
  rejectSuggestion: new RejectSuggestion(deps),
  getUsageSummary: new GetUsageSummary(deps),
  getStatus: new GetAiStatus(deps),
})

export type AiModule = ReturnType<typeof createAiModule>
