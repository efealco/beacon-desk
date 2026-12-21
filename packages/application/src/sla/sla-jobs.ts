import type { JobQueue } from '../ports/job-queue'
import type { SlaModule } from './sla-module'

export const SLA_SCAN_JOB = 'sla.scan'

/**
 * Registers the SLA scan with a job queue and schedules it. Both composition roots call this,
 * so the job is wired the same way on the server and in the Service Worker.
 */
export async function registerSlaJobs(
  jobs: JobQueue,
  sla: SlaModule,
  everyMs: number,
): Promise<void> {
  jobs.register(SLA_SCAN_JOB, () => sla.scan.execute().then(() => undefined))
  await jobs.schedule(SLA_SCAN_JOB, everyMs)
}
