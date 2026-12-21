import {
  asArticleId,
  asOrganizationId,
  asUserId,
  draftArticle,
  publishArticle,
  type KnowledgeArticle,
} from '@beacon/domain'
import type { Repositories } from '@beacon/application'
import { DEMO_ORGANIZATION, DEMO_PERSONAS } from './demo-data'

interface DemoArticle {
  readonly id: string
  readonly title: string
  readonly tags: readonly string[]
  readonly body: string
  readonly published: boolean
  /** Hours before "now" at seed time, so the demo always looks recent. */
  readonly ageHours: number
}

const ADA = DEMO_PERSONAS[0].id

/** Articles that answer the demo tickets. All content is fictional. */
export const DEMO_ARTICLES: readonly DemoArticle[] = [
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002001',
    title: 'Troubleshooting 502 errors at checkout',
    tags: ['checkout', 'payments', 'errors'],
    body: `A **502 Bad Gateway** on the payment step usually means the payment provider's gateway
did not answer in time, not that your store is broken.

## What to check

1. Open the status page and look for an open incident on payments.
2. Retry one test order in an incognito window to rule out a stuck session.
3. Check the retry logs in the dashboard under **Integrations > Payments**.

If the status page is green and the 502 continues for more than 15 minutes, open a ticket with
the order ids, the time of the first failure (UTC) and a sample request id from the logs.`,
    published: true,
    ageHours: 30 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002002',
    title: 'Where to find the status page and incident updates',
    tags: ['status', 'incidents'],
    body: `The public status page lists current incidents per component: API, checkout, webhooks,
exports and the dashboard.

Each incident shows its start time, the affected components and the latest update. Subscribe to
email or RSS notifications on the status page to be told when an incident opens or resolves.

Incidents are updated at least every 30 minutes while they are open. A resolved incident stays
on the page for 14 days so you can match it to your own logs.`,
    published: true,
    ageHours: 90 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002003',
    title: 'Duplicate charges and how refunds work',
    tags: ['billing', 'refunds', 'duplicate-charge'],
    body: `A customer is sometimes charged twice when the first attempt times out but still succeeds
at the bank. The second attempt then appears as a duplicate on the card statement.

## Refund steps

1. Confirm both charges in **Payments > Transactions** and note the invoice id.
2. Refund the duplicate charge, not the original, from the transaction's menu.
3. Refunds go back to the original payment method within 5 to 10 business days.

Refunds cannot be reversed. Partial refunds are allowed up to the captured amount.`,
    published: true,
    ageHours: 60 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002004',
    title: 'Read-only access for finance and other viewers',
    tags: ['roles', 'permissions', 'members'],
    body: `Roles control what each teammate can do:

- **Owner** and **Admin** manage members, the knowledge base and SLA policies.
- **Agent** works tickets and reads the knowledge base.
- **Requester** sees only their own tickets and published articles.

To give someone read-only access to reports, add them as an **Agent** with no ticket
permissions, or ask an admin to create a viewer seat. Viewers cannot change settings, reply to
tickets or export data.`,
    published: true,
    ageHours: 40 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002005',
    title: 'Webhook delivery delays and retries',
    tags: ['webhooks', 'delivery', 'retries'],
    body: `Webhooks are sent asynchronously. Under load, a delivery can arrive several minutes after
the event, but the normal target is under 30 seconds.

## Retry policy

If your endpoint does not return a 2xx response within 10 seconds, we retry with exponential
backoff: after 1, 5, 30 and 120 minutes, then every 2 hours for up to 3 days.

## What to do

- Return \`200\` quickly and process the payload in a background job.
- Use the event \`id\` to ignore duplicates, because a retry can repeat a delivery.
- Check **Webhooks > Deliveries** to see each attempt and its response code.`,
    published: true,
    ageHours: 20 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002006',
    title: 'Exporting orders to CSV: limits and pagination',
    tags: ['exports', 'csv', 'orders'],
    body: `CSV exports return up to **10,000 rows** per file. If your range has more rows, the export
is split and the last file contains a note in its footer.

## Exporting everything

1. Narrow the date range to one month or less.
2. Export each month separately, or use the API endpoint \`GET /api/orders\`, which is paginated
   with a \`cursor\` and returns up to 100 rows per page.

Exports are kept for 7 days and are only available to owners and admins.`,
    published: true,
    ageHours: 72 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002007',
    title: 'API rate limits and the 429 response',
    tags: ['api', 'rate-limits'],
    body: `Each API key may make **600 requests per minute**. Burst traffic above that returns
\`429 Too Many Requests\` with a \`Retry-After\` header in seconds.

## Handling 429 responses

- Wait for the number of seconds in \`Retry-After\` before retrying.
- Spread bulk imports across minutes instead of sending them in one burst.
- Use list endpoints with \`limit=100\` to reduce the number of calls.

Higher limits are available on the Business plan. Ask support to review your usage first.`,
    published: true,
    ageHours: 50 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002008',
    title: 'Setting up single sign-on (SSO)',
    tags: ['sso', 'security', 'authentication'],
    body: `SSO lets your team sign in with the company identity provider (Okta, Azure AD or Google
Workspace).

## Setup

1. Open **Settings > Security > SSO** as an owner.
2. Copy the callback URL into your identity provider as the SAML or OIDC redirect URI.
3. Paste the issuer URL and the client certificate or secret, then test with one account.
4. Turn on **Require SSO** only after the test login works, or owners may be locked out.

Users who sign in through SSO are created automatically with the **Agent** role. Change it in
**Members** if needed.`,
    published: true,
    ageHours: 35 * 24,
  },
  {
    id: '0b9e6f1a-6d1f-4c35-9d5b-1f0d4a002009',
    title: 'Data retention policy',
    tags: ['privacy', 'retention'],
    body: `Ticket data is kept for 24 months after a ticket is closed, and then deleted. Attachments
are kept for 12 months.

TODO: confirm the retention periods for backups with legal before publishing.`,
    published: false,
    ageHours: 10 * 24,
  },
]

/**
 * Inserts the demo knowledge base through domain factories, so seeded articles obey the
 * same rules as articles created through the API. Called from seedDemoData.
 */
export async function seedDemoArticles(
  repos: Pick<Repositories, 'knowledge'>,
  now: Date,
): Promise<void> {
  const organizationId = asOrganizationId(DEMO_ORGANIZATION.id)
  const authorId = asUserId(ADA)
  for (const seed of DEMO_ARTICLES) {
    const createdAt = new Date(now.getTime() - seed.ageHours * 3_600_000)
    const draft = draftArticle(
      {
        id: asArticleId(seed.id),
        organizationId,
        authorId,
        title: seed.title,
        body: seed.body,
        tags: seed.tags,
      },
      createdAt,
    )
    const article: KnowledgeArticle = seed.published ? publishArticle(draft, createdAt) : draft
    await repos.knowledge.insert(article)
  }
}
