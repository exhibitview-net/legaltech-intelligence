# Public, URL-only Codex acceptance test — October 25, 2026

The configuration contained the public URL only. No ExhibitView credentials were provided. This validates retrieval, not fresh source-page verification.

**All six public ExhibitView MCP tools succeeded across nine real calls.** No credentials were supplied, and no shell, files, browser, other MCP servers, or source-page research were used.

| Tool | Calls | Result |
|---|---:|---|
| `search_transactions` | 2 | September funding and Harvey records |
| `get_transaction` | 3 | Harvey’s March, July and September details |
| `summarize_activity` | 1 | Harvey incremental funding subtotal |
| `get_company_history` | 1 | Fearn history |
| `search_events` | 1 | Legalweek 2027 using `as_of: 2026-10-25` |
| `get_event` | 1 | Matching event, original claims and conflicts |

**September 2026 funding:** the activity search returned six reviewed core transactions, with no further page.

| Company | Recorded activity | Amount and qualifications |
|---|---|---|
| Concorda | September 8 | US$3.8M seed; US$3.81M/SAFE tracker estimate is not another round. [Source](https://www.thefashionlaw.com/a-running-timeline-of-legal-tech-funding-and-ma-tfl/) |
| Harvey | September 9 and 24 | US$550M plus US$50M extension; one round. Sources below. |
| Magnar | September 9 | US$8M Series A; supplied coverage alternatively dates it September 24. Primary announcement date remains unresolved. [Source](https://www.thefashionlaw.com/a-running-timeline-of-legal-tech-funding-and-ma-tfl/) |
| Iusful | September 16 | €2M pre-seed; September 17 coverage describes the same round. [September 16](https://borsa.corriere.it/news/73_2026-09-16_tlb/), [September 17](https://www.startupbusiness.it/en/e2-million-funding-round-for-iusfuls-legal-services/198382/) |
| Chamelio | September 22 | US$26M Series A; stored report resolves the earlier claim that no dedicated release existed. [Source](https://www.prnewswire.com/news-releases/chamelio-raises-26m-series-a-to-replace-legacy-clm-with-ai-native-in-house-legal-operations-302886011.html) |
| Noxtua | September 23 | €100M lower-bound amount; excluded from incremental subtotal because new capital versus secondary purchases is unspecified. Majority ownership is not counted again as an acquisition. [Source](https://www.noxtua.com/news/press-releases/series-c) |

**Harvey:** `summarize_activity` returned **US$800M** in disclosed incremental funding for January–September 2026: three eligible components across three transactions.

- **March 25:** US$200M growth round at US$11B valuation, co-led by GIC and Sequoia. The structured `round` field says `"series s"`, but the report explicitly says a numbered series was not disclosed—an internal inconsistency. Conflicting GV/OpenAI Startup Fund references were excluded. [Harvey](https://www.harvey.ai/blog/harvey-raises-growth-round-at-dollar11-billion-valuation-co-led-by-gic-and-sequoia), [GIC](https://www.gic.com.sg/newsroom/all/harvey-raises-at-11-billion-valuation-to-scale-agents-across-law-firms-and-enterprises/)
- **July 28:** completed strategic investment from Goldman Sachs Alternatives and J.P. Morgan Growth Equity Partners; amount undisclosed and omitted from the subtotal. [Source](https://www.harvey.ai/blog/harvey-announces-strategic-investment-from-goldman-sachs-and-jp-morgan)
- **September 9:** US$550M at US$15.5B valuation, co-led by Diffusion and Lightspeed; **September 24:** US$50M extension from Teachers’ Venture Growth. Combined round: **US$600M**. The US$600.3M / Series H / September 10 tracker claim is superseded; Series F is secondary reporting, and official releases supply no round label. [Announcement](https://www.harvey.ai/blog/harvey-raises-dollar550m-at-a-dollar155b-valuation-to-help-legal-teams-own-their-intelligence), [Extension](https://www.harvey.ai/blog/harvey-announces-investment-from-ontario-teachers-pension-plan-and-deepens-its-commitment-to-canada)

**Fearn:** one recorded transaction: **US$5.5M seed on June 10**, led by Kindred Ventures with a16z Speedrun, Designer Fund and Essence VC. September 23 coverage remains a **pending, supplied `later_coverage` milestone**, not new financing; original report text also mentions September 24. Sources: [company release](https://www.prnewswire.com/news-releases/fearn-raises-5-5-million-seed-to-end-the-two-tier-patent-system-302796012.html), [Kindred archive](https://kindredventures.com/news/?post_types=announcement), [Fundz](https://app.fundz.net/fundings/fearn-funding-round-1c9ebe).

**Legalweek New York 2027:** search returned `legalweek-new-york-2027`, then detail retrieval succeeded. `get_event` accepts an ID, not `as_of`; the requested date was applied to the search.

- Supplied dates: **March 1–3, 2027**, in-person, New York.
- **`review_status: supplied_unverified`**, `schedule_status: dated`, **`last_verified: null`**, `research_as_of: 2026-10-10`.
- Venue conflict: “North Javits Center, 445 11th Ave.” versus “North Javits Center.”
- Organizer conflict: “ALM / Law.com” versus “ALM.”
- Official-website conflict: Legalweek homepage, its `2026-exhibitors` page, and Mitratech’s guide. Canonical venue, organizer, official website and registration URL remain null.
- Original notes mention alternative **March 8–11** dates in third-party calendars. Inputs claim “Announced” and verification on October 10; those claims do **not** establish independent confirmation.

All five supplied event sources: [Legalweek](https://www.event.law.com/legalweek/), [Opus 2](https://www.opus2.com/resources/events/legalweek/), [exhibitors page](https://www.event.law.com/legalweek/2026-exhibitors), [attendee page](https://www.event.law.com/legalweek/who-is-attending?page=125&per-page=50), [Mitratech](https://mitratech.com/blog/best-legal-ops-conferences-a-comparison-guide/).

Funding dataset: `2026-10-10.2`; events: `events-2026-10-10.1`. “Reviewed” reflects selected checks recorded in supplied reports, not fresh verification or exhaustive market coverage.