# Publishing the VS Code extension

Why this exists: the extension gives VS Code users a one-click way to add the ExhibitView MCP server, and its listings on the Visual Studio Marketplace and Open VSX link back to https://mcp.exhibitview.net/. This file lists the exact steps so anyone on the team can publish a release without guessing.

This file is not packaged into the `.vsix` (see `.vscodeignore`).

## Before every release

In `vscode-extension/`, with Node.js 22 or later:

```
npm ci
npm test
npx @vscode/vsce package
```

- `npm test` runs the unit tests and then the integration tests in a real VS Code window (downloaded into `.vscode-test/` on first run).
- `vsce package` writes `exhibitview-legaltech-<version>.vsix`. The `.vsix` is gitignored.
- Bump `version` in `package.json` and add an entry to `CHANGELOG.md` for every new release. The Marketplace rejects a version number it has seen before.
- To try the build yourself: in VS Code, open the Extensions view, then the `...` menu, then **Install from VSIX**.

## Visual Studio Marketplace

### Create the publisher (one time)

The extension's `publisher` field is `exhibitview`. That ID has to exist before the first upload. Check https://marketplace.visualstudio.com/publishers/exhibitview first: on 26 December 2026 it returned 404, so the ID was still free.

- Go to https://marketplace.visualstudio.com/manage.
- Sign in with a Microsoft account for growth@exhibitview.net. If that address has no Microsoft account yet, choose to create one with the existing email address and confirm the code Microsoft sends to that inbox.
- Select **Create publisher**.
- **ID:** `exhibitview`. The ID can't be changed later. If it is taken, pick another and change `publisher` in `package.json` to match before you package.
- **Name:** `ExhibitView`.
- Optional but useful: add the logo, `https://exhibitview.net/` as the website, and growth@exhibitview.net as the support email on the publisher's Details tab.
- Save.

### Upload the extension (recommended: web upload)

The web upload needs no access token.

- Run `npx @vscode/vsce package` as above.
- Go to https://marketplace.visualstudio.com/manage/publishers/exhibitview.
- Select **New extension**, then **Visual Studio Code**.
- Drag in the `.vsix` file and confirm.
- The Marketplace scans the package. It usually goes live within a few minutes at https://marketplace.visualstudio.com/items?itemName=exhibitview.exhibitview-legaltech.
- For later versions, open the extension's `...` menu on the same page and choose **Update**, then upload the new `.vsix`.

### Upload from the command line (optional)

`vsce publish` needs a credential. Note that Azure DevOps retires global Personal Access Tokens on 27 January 2027, and the docs now recommend Trusted Publishing from GitHub Actions instead ([publishing docs](https://code.visualstudio.com/api/working-with-extensions/publishing-extension)).

- Before 27 January 2027 you can still create a Personal Access Token in Azure DevOps (https://dev.azure.com, User settings, Personal access tokens) with organization **All accessible organizations** and scope **Marketplace: Manage**, then run `npx @vscode/vsce login exhibitview` and `npx @vscode/vsce publish`.
- For automated releases, set up a Trusted Publishing policy on the publisher page (**Trusted Publishing**, then **Create**, with owner `exhibitview-net`, repository `legaltech-intelligence` and the workflow file name), then publish from a GitHub Actions workflow with `id-token: write` permission running `npx @vscode/vsce publish --oidc`. Adding that workflow needs a GitHub token with workflow scope.

### Verified publisher badge (later)

The Marketplace only verifies a domain after the publisher has had an extension listed for at least six months. Around June 2027, add `exhibitview.net` under the publisher's Details tab, **Verified domain**, and add the TXT record it gives you to DNS.

## Open VSX (second free listing)

Open VSX (https://open-vsx.org) is the Eclipse Foundation's extension registry, used by VSCodium, Cursor, Windsurf, Gitpod and other VS Code based editors. The same `.vsix` works there.

### Set up the account (one time)

- Create an Eclipse account at https://accounts.eclipse.org/user/register with growth@exhibitview.net. In the **GitHub Username** field, enter `exhibitview-net`.
- Go to https://open-vsx.org, select the account icon at the top right and sign in with the `exhibitview-net` GitHub account.
- On your open-vsx.org profile page, select **Log in with Eclipse**, then **Show Publisher Agreement**, read it and select **Agree**.
- Go to https://open-vsx.org/user-settings/tokens, select **Generate New Token**, describe it (for example "laptop") and copy the value. It is shown only once. Keep it in a password manager, never in the repo.

### Create the namespace (one time)

The namespace must match `publisher` in `package.json`. On 26 December 2026 the `exhibitview` namespace did not exist yet.

```
npx ovsx create-namespace exhibitview -p <token>
```

To show the extension as verified, claim ownership of the namespace afterwards by following https://github.com/eclipse/openvsx/wiki/Namespace-Access (it is a GitHub issue in the `EclipseFdn/open-vsx.org` repository).

### Publish

```
npx ovsx publish exhibitview-legaltech-<version>.vsix -p <token>
```

Open VSX scans the package (including a check for leaked secrets) and the extension appears at https://open-vsx.org/extension/exhibitview/exhibitview-legaltech.

## After publishing

- Install the published extension in a clean VS Code profile, run **MCP: List Servers**, and ask one question in agent mode to confirm a real tool call works.
- Add the Marketplace and Open VSX links to the repository `README.md` and to the setup guides at https://mcp.exhibitview.net/setup.
