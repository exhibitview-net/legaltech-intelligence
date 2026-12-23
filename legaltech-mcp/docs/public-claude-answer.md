# URL-only Claude Code test — October 25, 2026

An isolated MCP configuration had only the public URL, with no headers or credentials. This was a two-tool smoke test, not the full quality suite. The first invocation crashed in the local Bun runtime; a retry excluding local settings succeeded. Existing user settings and ongoing tests were preserved.

**Connection result:** I reached the `exhibitviewPublic` MCP with no ExhibitView token or headers. `search_transactions` and `get_transaction` both returned data (dataset version `2026-10-10.2`). I used only those two tools, plus loading their definitions. I did not run the Python script you pasted, because the prompt rules out shell and other tools.

**Harvey funding, September 2026** (record `harvey-2026-09-09-funding`, status: reviewed, scope: core)

- **September 9 announcement:** US$550 million (reported) at a US$15.5 billion valuation.
- **September 24 extension:** US$50 million (reported).
- **Combined round total:** US$600 million. The official releases don't give a round label.
- **Investors:** Diffusion and Lightspeed Venture Partners co-led. Sapphire Ventures, Whale Rock, Sequoia, Kleiner Perkins, a16z, Coatue, Conviction, Elad Gil, Evantic, GIC, Goldman Sachs Alternatives, Verified Capital and WNDR participated. Teachers' Venture Growth (Ontario Teachers' Pension Plan) invested in the extension.
- **Product:** AI for legal research, drafting, document analysis and legal workflows.

**Qualifications from the record:**
- The source report says both official releases were checked live, and that this is one round with an extension.
- A conflicting tracker entry (US$600.3M "Series H", dated September 10) is marked as superseded. The "Series F" label comes from secondary reporting.
- The evidence comes from the supplied monthly report (`September.rtf`). The links were not rechecked when the data was imported.
- The dataset covers January–September 2026 and is not exhaustive.

**Sources returned:**
- September 9 announcement: https://www.harvey.ai/blog/harvey-raises-dollar550m-at-a-dollar155b-valuation-to-help-legal-teams-own-their-intelligence
- September 24 extension: https://www.harvey.ai/blog/harvey-announces-investment-from-ontario-teachers-pension-plan-and-deepens-its-commitment-to-canada
- Company website: https://www.harvey.ai
