// SEO_ASTRO_PLAN.md §5.3 + §16.1.
// ⚠ Astro 5 API: this file lives at src/content.config.ts (NOT src/content/config.ts),
// and collections take `loader:`, not `type:`. Writing the Astro 4 form fails at build
// with a non-obvious error — see §16.1.
import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

/**
 * Verification gate.
 *
 * §5.2 makes `sources[]` and `lastVerified` non-optional, and §16.8 requires a licensed
 * human to sign off every record before it publishes under an IRDAI-licensed name.
 * But the 10 records migrated out of js/policy-data.js predate that pipeline and have
 * no clause-level citation yet.
 *
 * Rather than weaken the schema to let them through, records carry an explicit status
 * and the refinement below enforces the §5.2 contract on anything claiming to be
 * `verified`. `migrated` records build fine but are filtered out of page generation by
 * publishablePlans() in src/lib/plans.ts — so an unverified record can never silently
 * become a published page.
 */
const verificationStatus = z.enum(['migrated', 'extracted', 'verified'])

const source = z.object({
  label: z.string(),
  url: z.string().url(),
  /** Clause reference where the figure was read, e.g. "Section C.1.a". §16.7. */
  clause: z.string().optional(),
})

const plans = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/plans' }),
  schema: z
    .object({
      id: z.string(),
      category: z.enum([
        'term',
        'health',
        'super-topup',
        'senior-health',
        'critical-illness',
        'personal-accident',
        'hospital-cash',
      ]),
      insurer: z.string(),
      insurerShort: z.string().optional(),
      name: z.string(),
      slug: z.string(),
      insurerSlug: z.string(),

      tagline: z.string().optional(),
      subtitle: z.string().optional(),
      monogram: z.string().optional(),
      accent: z.string().optional(),
      /**
       * Insurer logo filename in assets/logos/. Present in the migrated data all along but
       * absent from this schema until 2026-09-11, so Zod silently stripped it and the plan
       * template could not show a logo — worth remembering that a field missing HERE looks
       * exactly like a field missing from the data.
       */
      logo: z.string().optional(),

      score: z.number().min(0).max(5),
      scoreBreakdown: z
        .object({
          features: z.number(),
          insurer: z.number(),
          premium: z.number(),
        })
        .optional(),

      metrics: z.object({
        csr: z.number().min(0).max(100),
        complaints: z.number(),
        solvency: z.number().optional(),
        network: z.number().optional(),
        businessCr: z.number().nullable().optional(),
      }),

      entryAge: z.string().optional(),
      coverRange: z.string().optional(),
      tenure: z.string().optional(),

      // Health-shaped fields. Optional because term plans do not carry them.
      restoration: z.string().optional(),
      bonus: z.string().optional(),
      roomRent: z.string().optional(),
      consumables: z.string().optional(),
      waiting: z
        .object({
          ped: z.number().optional(),
          specific: z.number().optional(),
          maternity: z.string().optional(),
        })
        .optional(),

      // Term-shaped fields.
      criticalIllness: z.string().optional(),
      premiumBreak: z.boolean().optional(),
      lifeStageBoost: z.boolean().optional(),
      smartExit: z.boolean().optional(),

      premiums: z.record(z.number()),

      bestFor: z.array(z.string()).default([]),
      tags: z.array(z.string()).default([]),
      features: z.array(z.string()).min(4),
      covered: z.array(z.string()).min(3),
      notCovered: z.array(z.string()).min(3),
      riders: z.array(z.string()).default([]),
      pros: z.array(z.string()).min(3),
      // A plan with no cons reads as an advertisement. §5.3, §16.4.
      cons: z.array(z.string()).min(2),
      verdict: z.string().min(200),

      verificationStatus,
      lastVerified: z.coerce.date().optional(),
      sources: z.array(source).default([]),
      /** Free-text note on what still needs checking before this record can be published. */
      verificationNote: z.string().optional(),
      /**
       * Field names whose value has NOT been confirmed against a primary source — rendered as
       * a "TBD" marker beside that figure on the page (§11: never present an unsourced number
       * as though it were sourced). Use the same names the template reads: 'coverRange',
       * 'entryAge', 'tenure', 'roomRent', 'metrics.csr', and so on.
       *
       * A record can be `verified` and still list fields here: verified means the owner has
       * approved publishing the record, not that every figure in it has a citation.
       */
      unverifiedFields: z.array(z.string()).default([]),
    })
    .superRefine((plan, ctx) => {
      // The §5.2 contract, enforced only where the record claims to be verified.
      if (plan.verificationStatus !== 'verified') return

      if (!plan.lastVerified) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['lastVerified'],
          message: `Plan "${plan.id}" is marked verified but has no lastVerified date (§5.2).`,
        })
      }
      if (plan.sources.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['sources'],
          message: `Plan "${plan.id}" is marked verified but cites no sources (§5.2, §11).`,
        })
      }
    }),
})

const insurers = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/insurers' }),
  schema: z.object({
    name: z.string(),
    slug: z.string(),
    /** 'life' insurers sell term; 'general'/'health' insurers sell the health family. */
    kind: z.enum(['life', 'health']),
    logo: z.string(),
    accent: z.string(),
    initials: z.string(),
    score: z.number().min(0).max(5).optional(),
    csr: z.number().min(0).max(100).optional(),
    complaints: z.number().optional(),
    solvency: z.number().optional(),
    businessCr: z.number().nullable().optional(),
  }),
})

const personas = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/personas' }),
  schema: z.object({
    key: z.string(),
    label: z.string(),
    ageRange: z.string(),

    // Presentation hints for the picker tile, authored alongside the copy in
    // js/policy-data.js. `icon` is a sprite id without the `i-` prefix; `tone` is the
    // icon-tile modifier class ('', 'teal', 'warm').
    icon: z.string().default('target'),
    tone: z.string().default(''),
    teaser: z.string().default(''),

    headline: z.string().default(''),
    intro: z.string().default(''),

    pains: z
      .array(
        z.object({
          icon: z.string().default('alert-triangle'),
          heading: z.string(),
          body: z.string(),
          /** The one-line figure under a pain point, where there is one. */
          stat: z.string().optional(),
        }),
      )
      .default([]),
    planRecommendations: z
      .array(z.object({ planId: z.string(), reason: z.string() }))
      .default([]),
    faqs: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    relatedPersonas: z.array(z.string()).default([]),
    searchIntent: z.array(z.string()).default([]),
  }),
})

/**
 * §1027 — the glossary. `definition` is verbatim policy-wording text with its UIN; `plain`
 * and `whyItMatters` are ours. Records are generated by scripts/build-glossary.mjs, which
 * only writes a term once it has an editorial layer, so every published term has both halves.
 */
const glossary = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/glossary' }),
  schema: z.object({
    slug: z.string(),
    term: z.string(),
    /** Verbatim from the wording — never paraphrase this into our own words. */
    definition: z.string(),
    source: z.object({
      insurer: z.string(),
      document: z.string(),
      uin: z.string(),
      file: z.string(),
    }),
    plain: z.string(),
    whyItMatters: z.string(),
    related: z.array(z.string()).default([]),
  }),
})

/**
 * §9.4 Phase 2 — long-form guides, authored as MDX.
 *
 * Unlike every other collection here, these are **hand-written and not generated**: there is
 * no data file behind them and `npm run migrate` does not touch them. §1260 calls guides
 * "genuine editorial … slowest to produce, highest per-page value", and the schema is built
 * to keep that honest.
 *
 * `sources` is required and must not be empty. A guide on a YMYL topic that cites nothing is
 * the exact shape of content §13 warns about, and requiring the citation at the schema level
 * means a build fails rather than a thin guide publishing quietly.
 */
const guides = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/guides' }),
  schema: z.object({
    title: z.string(),
    /** Bare page title for fitTitle(); the brand suffix is added by title(). */
    shortTitle: z.string().optional(),
    description: z.string(),
    /** One-sentence answer for the top of the page — the §8 block 3 idea, applied to guides. */
    answer: z.string(),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    /** Glossary slugs this guide explains in passing — used for the mesh (§9.3). */
    terms: z.array(z.string()).default([]),
    /** Where the facts came from. Required: see the note above. */
    sources: z.array(z.object({ label: z.string(), url: z.string().url().optional() })).min(1),
    draft: z.boolean().default(false),
  }),
})

/**
 * News: one JSON file per item, written by hand or by the every-other-day scheduled task.
 * `npm run migrate` does not touch this folder.
 *
 * The schema is the editorial gate, because nobody reviews each item before it builds. An
 * item needs a dated page on an official site (the regulator or the insurer itself, never a
 * blog or an aggregator), and the length caps force a paraphrase rather than a paste.
 */
const OFFICIAL_SOURCES = [
  'irdai.gov.in',
  'policyholder.gov.in',
  'cioins.co.in',
  'pib.gov.in',
  'hdfcergo.com',
  'tataaig.com',
  'tataaia.com',
  'hdfclife.com',
  'iciciprulife.com',
  'icicilombard.com',
  'axismaxlife.com',
  'bajajlifeinsurance.com',
  'bajajgeneralinsurance.com',
  'nivabupa.com',
  'careinsurance.com',
  'starhealth.in',
  'adityabirlahealthinsurance.com',
  'adityabirlacapital.com',
  'sbigeneral.in',
]

function isOfficial(url: string) {
  const { protocol, hostname } = new URL(url)
  return (
    protocol === 'https:' &&
    OFFICIAL_SOURCES.some((host) => hostname === host || hostname.endsWith(`.${host}`))
  )
}

const news = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/news' }),
  schema: z
    .object({
      title: z.string().min(20).max(80),
      /** What happened, in our words. */
      summary: z.string().min(60).max(320),
      /** What a policyholder can do with it. Never a recommendation to buy a product. */
      forYou: z.string().min(40).max(260),
      topic: z.enum(['claims', 'health', 'life', 'motor', 'rules']),
      sourceName: z.string(),
      sourceUrl: z.string().url().refine(isOfficial, 'sourceUrl must be an official site'),
      /** The date on the source page, not the date we found it. */
      publishedOn: z.coerce.date(),
      addedOn: z.coerce.date(),
    })
    .strict()
    .refine((item) => item.publishedOn <= item.addedOn, 'publishedOn is after addedOn'),
})

export const collections = { plans, insurers, personas, glossary, guides, news }
