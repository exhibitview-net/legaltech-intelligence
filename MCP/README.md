# ExhibitView MCP connection page

Public URL: https://exhibitview-mcp.vercel.app/
Public MCP endpoint: https://exhibitview-intelligence.vercel.app/public/mcp (no authentication)

Dedicated Vercel project: exhibitview-mcp, prj_Cf5WkB8DWOo2bmd8CGfu8tr5pPmV. Team: team_rDiuOqJEImNzq4BFOxeE1PUb. No custom domains or microfrontends. The main website and MCP backend are separate projects. Canonical local source is recorded in deployment-safety.json.

Current research-example release: dpl_A6CBtHERyVb6rtibkP7eXGNdeTV4. Both the exact staged build and permanent public domain passed 16 route/asset checks and four private-file exclusion checks. See staged-verification.json and production-verification.json. Desktop browser checks confirmed no scrolling was needed at the inspected laptop viewport, all images loaded, client tabs worked and the setup prompt copied. Small-screen stacking is implemented but mobile devices have not been manually tested in this release.

Before every release, use the ExhibitView CLI login, verify actual project/team/domain ownership, run node check-deployment-safety.mjs, and stage with --prod --skip-domain. Record the exact new deployment identity only after the Vercel API confirms its project ID. Run verify-hosted.mjs against that exact build using PAGE_VERIFY_VERCEL=true and PAGE_VERCEL_CONFIG pointing to the private ExhibitView CLI configuration directory. Promote only a verified build, then run node verify-hosted.mjs https://exhibitview-mcp.vercel.app without platform login. Preserve the previous healthy deployment for recovery.

Never upload .env files, private credentials or hosting-login directories. Public Copilot and Claude JSON configurations and the Codex TOML contain only the endpoint and no authentication. The public flow must never ask for a token or environment variable. Copilot testing is intentionally deferred to the user; VS Code was not installed. The published client status must reflect actual testing, not documentation compatibility alone.

Official Copilot configuration reference: https://code.visualstudio.com/docs/agents/reference/mcp-configuration

## Existing page behavior and earlier verification

The standalone index.html remains directly openable beside its assets. Sample answers are static previews, not live queries. No tokens are embedded, collected or sent by this page. Product/video/booking destinations were inherited from ExhibitView's existing website. The Vimeo iframe loads only after clicking Play; playback depends on Vimeo and an external link is also provided.

The earlier October 10 layout record remains in verification.json (1440×900, 1366×768, 1280×720, 1280×680 and a 390px mobile view). Those earlier results are historical; the October 25 release was checked at the available desktop viewport. Mobile scrolling is intentionally retained for readability.

The supplied Google badge opens https://www.google.com/preferences/source?q=exhibitview.net . It does not automatically select ExhibitView, and availability in Google's account-dependent selection tool has not been confirmed. Reference: https://developers.google.com/search/docs/appearance/preferred-sources . The supplied Claude, Copilot and OpenAI logos and product screenshot remain unchanged.


Current onboarding: choose the assistant, click the primary Copy setup prompt button, then paste it into that assistant. Each primary button copies brief client-specific installation instructions, preserves existing connections and ends after configuration plus any restart guidance. No automatic research queries, extra assistant sessions or log inspection. ChatGPT and clients that cannot change settings receive brief manual steps. Configuration saved is distinct from tool use tested. The secondary Copy server URL button supports manual configuration. Copilot instructions cover both CLI and VS Code. The optional VS Code link uses the official vscode:mcp/install format; the app must already be installed. Codex CLI and Claude Code were tested against the public endpoint; Copilot, ChatGPT and Claude web/Desktop remain app-test pending. A usage/analytics disclosure is served at /usage. The old authenticated /mcp remains available for existing tests.

Expanded landing page: compact setup retained, two supplied answer screenshots with full-image links and accessible text/source excerpts, events research preview, six copyable questions and seven native FAQ accordions. GitHub documentation is public at https://github.com/exhibitview-net/legaltech-mcp ; it contains documentation/configuration, not the private application source or research dataset. Desktop 1440px and mobile 390px checked without horizontal overflow. Existing setup-only prompts preserved.
