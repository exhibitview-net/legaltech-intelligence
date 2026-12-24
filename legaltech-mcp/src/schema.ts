import {z} from 'zod';

export const dateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s,'Invalid calendar date');
export const amountSchema=z.object({value:z.number().finite().positive(),currency:z.enum(['USD','EUR','GBP','AUD','BRL']),qualifier:z.enum(['reported','approximate','lower_bound'])});
export const milestoneSchema=z.object({date:dateSchema,kind:z.enum(['announcement','extension','completion','later_coverage']),date_precision:z.enum(['day','qualified']),date_label:z.string(),alternative_dates:z.array(dateSchema),amount:amountSchema.nullable(),amount_eligible_for_subtotal:z.boolean(),review_status:z.enum(['reviewed','pending']),evidence_level:z.enum(['report_primary','report_secondary','supplied']),source_report:z.string(),notes:z.string()});
const sourceSchema=z.object({label:z.string(),url:z.string().url().refine(s=>/^https?:\/\//.test(s)),report:z.string()});
const paragraphSchema=z.object({text:z.string(),url:z.string().url().optional(),bold:z.boolean().optional(),size:z.number().optional()});
export const transactionSchema=z.object({id:z.string().regex(/^[a-z0-9-]+$/),company_id:z.string(),company_name:z.string(),company_aliases:z.array(z.string()),website:z.string().url().nullable(),product:z.string(),category:z.string(),type:z.enum(['funding','funding_disclosure','debt_financing','acquisition','merger','majority_investment','asset_purchase','unresolved']),announcement_date:dateSchema.nullable(),buyer:z.string().nullable(),investors:z.string().nullable(),round:z.string().nullable(),milestones:z.array(milestoneSchema),review_status:z.enum(['reviewed','pending']),scope:z.enum(['core','borderline','unresolved']),sources:z.array(sourceSchema),report_evidence:z.array(z.object({report:z.string(),section:z.string(),paragraph_start:z.number().int(),paragraph_end:z.number().int(),title:z.string(),paragraphs:z.array(paragraphSchema)})),notes:z.array(z.string())});
export const datasetSchema=z.object({schema_version:z.literal(1),dataset_version:z.string(),coverage:z.object({start:dateSchema,end:dateSchema,exhaustive:z.literal(false),verification_basis:z.string()}),reports:z.array(z.object({file:z.string(),sha256:z.string().regex(/^[a-f0-9]{64}$/)})),reconciliations:z.array(z.object({company:z.string(),retained_date:dateSchema,merged_date:dateSchema,reason:z.string()})),transactions:z.array(transactionSchema)});
export type Transaction=z.infer<typeof transactionSchema>;
export type Dataset=z.infer<typeof datasetSchema>;
export type Milestone=z.infer<typeof milestoneSchema>;

// Canonical filter values. Category and round stay free strings so aliases ("Contracts", "ediscovery", "series b")
// keep working; strict enums would reject them. The lists go into the schema as examples and descriptions instead.
export const DEAL_CATEGORIES=['contracts','litigation_and_discovery','intellectual_property','legal_research','legal_operations','billing','courts','immigration','other_legaltech','unclassified'];
export const ROUNDS=['Pre-seed','Seed','Pre-Series A','Series A','Series B','Series C','Series D','Series E','Growth','Strategic'];
// One sentence shared by deal and event results, so every answer carries the same citation rule.
export const CITE_RULE='Link each finding to its source; label anything undisclosed rather than estimating it.';
export const filterSchema=z.object({
  query:z.string().max(200).optional().describe('Keywords or a short question, for example "AI contract review startups acquired". Every meaningful word must match; deal words (acquired, raised, contracts, IP, e-discovery) filter by type or category. Close spellings are used only when nothing matches exactly.'),
  company:z.string().max(200).optional().describe('Company name, domain or URL (harvey.ai, https://www.legora.com/). Matches the company as the target and as the buyer; add type=acquisition for what it bought.'),
  buyer:z.string().max(200).optional().describe('Acquirer name, for deals where this company is the buyer ("Legora", "Thomson Reuters").'),
  investor:z.string().max(200).optional().describe('Investor name, for rounds this investor took part in ("Sequoia", "Zeno Ventures").'),
  type:transactionSchema.shape.type.optional().describe('Deal type. M&A: acquisition, merger, asset_purchase, majority_investment. Financing: funding, debt_financing. funding_disclosure = historical totals, shown only when asked for. unresolved = pending leads.'),
  category:z.string().max(100).optional().describe('One of: '+DEAL_CATEGORIES.join(', ')+'. Case-insensitive; aliases accepted (ediscovery, IP, legal ops). Unknown values return valid_categories.').meta({examples:DEAL_CATEGORIES}),
  round:z.string().max(60).optional().describe('One of: '+ROUNDS.join(', ')+'. Case-insensitive; "Series A" includes "Series A-1". Unknown values return valid_rounds.').meta({examples:ROUNDS}),
  start_date:dateSchema.optional(),end_date:dateSchema.optional(),
  date_basis:z.enum(['announcement','activity','completion']).default('announcement').describe('Announcement = original transaction date. Activity = announcements/extensions; completion = closing milestones. Later coverage is never new activity.'),
  include_pending:z.boolean().default(false).describe('Include unresolved, borderline, and supplied-only records. They remain explicitly labelled.'),
  limit:z.number().int().min(1).max(100).default(20),offset:z.number().int().min(0).default(0)
}).refine(f=>!(f.start_date&&f.end_date&&f.start_date>f.end_date),'start_date must precede end_date');
export type Filter=z.infer<typeof filterSchema>;
