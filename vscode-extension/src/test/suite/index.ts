// Runs inside a real VS Code window started by @vscode/test-electron.
// A small runner without a test framework keeps the dev dependencies short.
import * as assert from 'node:assert/strict';
import * as vscode from 'vscode';
import type { ExhibitViewApi } from '../../extension';

const EXTENSION_ID = 'exhibitview.exhibitview-legaltech';

type Check = [name: string, fn: () => Promise<void> | void];

async function getApi(): Promise<ExhibitViewApi> {
	const ext = vscode.extensions.getExtension<ExhibitViewApi>(EXTENSION_ID);
	assert.ok(ext, `extension ${EXTENSION_ID} is installed`);
	return ext.activate();
}

async function setConnection(value: string | undefined): Promise<void> {
	await vscode.workspace.getConfiguration('exhibitview').update('connection', value, vscode.ConfigurationTarget.Global);
}

const checks: Check[] = [
	['the MCP provider API exists in this VS Code build', () => {
		assert.equal(typeof vscode.lm.registerMcpServerDefinitionProvider, 'function');
		assert.equal(typeof vscode.McpHttpServerDefinition, 'function');
	}],
	['the extension activates and returns its API', async () => {
		const api = await getApi();
		assert.equal(typeof api.provideMcpServerDefinitions, 'function');
	}],
	['by default the provider returns the public HTTP server', async () => {
		await setConnection(undefined);
		const defs = (await getApi()).provideMcpServerDefinitions();
		assert.equal(defs.length, 1);
		const def = defs[0];
		assert.ok(def instanceof vscode.McpHttpServerDefinition, 'definition is an McpHttpServerDefinition');
		assert.equal(def.label, 'ExhibitView Legaltech Intelligence');
		assert.equal(def.uri.toString(), 'https://mcp.exhibitview.net/public/mcp');
		assert.deepEqual(def.headers, {});
		assert.equal(def.version, '0.1.0');
	}],
	['the oauth setting switches to the sign-in endpoint', async () => {
		await setConnection('oauth');
		try {
			const def = (await getApi()).provideMcpServerDefinitions()[0] as vscode.McpHttpServerDefinition;
			assert.equal(def.uri.toString(), 'https://mcp.exhibitview.net/mcp/oauth');
		} finally {
			await setConnection(undefined);
		}
	}],
	['both commands are registered', async () => {
		const all = await vscode.commands.getCommands(true);
		assert.ok(all.includes('exhibitview.openDocs'), 'exhibitview.openDocs');
		assert.ok(all.includes('exhibitview.askExample'), 'exhibitview.askExample');
	}],
	['the manifest contributes the provider, setting and walkthrough', () => {
		const pkg = vscode.extensions.getExtension(EXTENSION_ID)!.packageJSON;
		assert.equal(pkg.contributes.mcpServerDefinitionProviders[0].id, 'exhibitview.legaltechIntelligence');
		assert.equal(pkg.contributes.walkthroughs[0].steps.length, 4);
	}],
];

export async function run(): Promise<void> {
	const failures: string[] = [];
	for (const [name, fn] of checks) {
		try {
			await fn();
			console.log(`  ok   ${name}`);
		} catch (err) {
			console.log(`  FAIL ${name}\n       ${err instanceof Error ? err.message : String(err)}`);
			failures.push(name);
		}
	}
	console.log(`\n${checks.length - failures.length} of ${checks.length} integration checks passed in VS Code ${vscode.version}`);
	if (failures.length > 0) {
		throw new Error(`${failures.length} integration check(s) failed`);
	}
}
