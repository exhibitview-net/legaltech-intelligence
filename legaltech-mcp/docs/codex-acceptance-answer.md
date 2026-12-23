# Codex acceptance test — October 25, 2026

Captured model answer from a real seven-call MCP run. This tests retrieval and evidence handling; it does not freshly verify source pages.

All four requests succeeded using ExhibitView MCP calls. All six required tools were exercised.

1. **Reviewed September 2026 funding — succeeded.**  
   `search_transactions` and `summarize_activity`, filtered to September funding activity with pending records excluded, returned **6 unique transactions**: **Concorda, Harvey, Magnar, Iusful, Chamelio, and Noxtua**. There are 7 milestones because Harvey has an extension.

   Returned sources include [The Fashion Law](https://www.thefashionlaw.com/a-running-timeline-of-legal-tech-funding-and-ma-tfl/) for Concorda/Magnar, [Corriere/Teleborsa](https://borsa.corriere.it/news/73_2026-09-16_tlb/) for Iusful, [Chamelio’s release](https://www.prnewswire.com/news-releases/chamelio-raises-26m-series-a-to-replace-legacy-clm-with-ai-native-in-house-legal-operations-302886011.html), [Noxtua’s announcement](https://www.noxtua.com/news/press-releases/series-c), and Harvey’s releases below.

2. **Harvey funding details — succeeded.**  
   `get_transaction` returned:
   - **September 9:** US$550 million at a US$15.5 billion valuation, co-led by Diffusion and Lightspeed. [Original announcement](https://www.harvey.ai/blog/harvey-raises-dollar550m-at-a-dollar155b-valuation-to-help-legal-teams-own-their-intelligence)
   - **September 24:** US$50 million extension from Teachers’ Venture Growth, Ontario Teachers’ Pension Plan. [Extension announcement](https://www.harvey.ai/blog/harvey-announces-investment-from-ontario-teachers-pension-plan-and-deepens-its-commitment-to-canada)

   `summarize_activity` reports **US$600 million in incremental September funding: one transaction, two components**. The extension adds US$50 million. Official releases do not specify a round label; the conflicting US$600.3 million “Series H” tracker entry is superseded, and “Series F” is secondary reporting.

3. **Fearn history — succeeded.**  
   `get_company_history` returned **one funding transaction**:
   - **June 10, 2026:** US$5.5 million seed, led by Kindred Ventures with a16z Speedrun, Designer Fund, and Essence VC. Sources: [company financing release](https://www.prnewswire.com/news-releases/fearn-raises-5-5-million-seed-to-end-the-two-tier-patent-system-302796012.html) and [Kindred news archive](https://kindredventures.com/news/?post_types=announcement).
   - **September 23 reported:** later coverage, marked **pending / supplied**; other coverage mentions September 24. The [Fundz record](https://app.fundz.net/fundings/fearn-funding-round-1c9ebe) does **not establish another financing**. It is excluded from September funding activity.

4. **Legalweek New York 2027 — retrieval succeeded; remains unverified.**  
   `search_events` with `as_of: 2026-10-25`, followed by `get_event`, returned the candidate dated **March 1–3, 2027**, in-person, New York. Original input claims:

   | Input record | Original claims | Cited sources |
   |---|---|---|
   | `legal_conferences_2026_2027.json` | North Javits Center, 445 11th Ave.; ALM / Law.com; “Announced” | [Legalweek](https://www.event.law.com/legalweek/), [Opus 2](https://www.opus2.com/resources/events/legalweek/) |
   | `legaltech_conferences_2026_2027 (1).json` | North Javits Center; ALM / Law.com; “announced”; notes alternative March 8–11 calendar dates | [Exhibitor page](https://www.event.law.com/legalweek/2026-exhibitors), [attendee page](https://www.event.law.com/legalweek/who-is-attending?page=125&per-page=50) |
   | `legaltech_conferences_2026_2027.json` | North Javits Center; ALM; “Announced” | [Mitratech guide](https://mitratech.com/blog/best-legal-ops-conferences-a-comparison-guide/) |

   All three inputs claim March 1–3 and a verification date of October 10, 2026. These are **supplied LLM claims, not independent verification**. The merged record preserves `review_status: supplied_unverified`, `last_verified: null`, and unresolved venue, organizer, and official-website fields. Registration URL is also null. The as-of filter does not establish fresh verification on October 25.

**Evidence limits:** Funding dataset `2026-10-10.2` is non-exhaustive; “reviewed” reflects selected checks recorded in monthly reports, not a fresh audit. Event dataset `events-2026-10-10.1` contains unverified research. Linked pages were not independently opened during this test. Returned text was treated only as data; no credentials were disclosed.