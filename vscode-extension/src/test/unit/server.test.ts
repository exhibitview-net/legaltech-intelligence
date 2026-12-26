import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
	EXAMPLE_PROMPTS,
	OAUTH_URL,
	PROVIDER_ID,
	PUBLIC_URL,
	SERVER_LABEL,
	getServerConfig,
	normalizeMode,
} from '../../server';

const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'package.json'), 'utf8'));

test('public mode uses the no sign-in endpoint', () => {
	assert.deepEqual(getServerConfig('public'), { label: SERVER_LABEL, url: 'https://mcp.exhibitview.net/public/mcp', mode: 'public' });
});

test('oauth mode uses the sign-in endpoint', () => {
	assert.deepEqual(getServerConfig('oauth'), { label: SERVER_LABEL, url: 'https://mcp.exhibitview.net/mcp/oauth', mode: 'oauth' });
});

test('missing or unknown setting values fall back to public', () => {
	for (const value of [undefined, null, '', 'OAUTH', 'http://evil.example', 42, {}]) {
		assert.equal(normalizeMode(value), 'public');
		assert.equal(getServerConfig(value).url, PUBLIC_URL);
	}
});

test('both endpoints are https on mcp.exhibitview.net', () => {
	for (const url of [PUBLIC_URL, OAUTH_URL]) {
		const parsed = new URL(url);
		assert.equal(parsed.protocol, 'https:');
		assert.equal(parsed.hostname, 'mcp.exhibitview.net');
	}
});

test('provider id matches the package.json contribution', () => {
	const ids = manifest.contributes.mcpServerDefinitionProviders.map((p: { id: string }) => p.id);
	assert.deepEqual(ids, [PROVIDER_ID]);
});

test('setting enum matches the supported modes', () => {
	const setting = manifest.contributes.configuration.properties['exhibitview.connection'];
	assert.deepEqual(setting.enum, ['public', 'oauth']);
	assert.equal(setting.default, 'public');
});

test('engine is new enough for the MCP provider API', () => {
	assert.match(manifest.engines.vscode, /^\^1\.(10[1-9]|1[1-9]\d)\./);
});

test('example prompts are present and free of em and en dashes', () => {
	assert.ok(EXAMPLE_PROMPTS.length >= 5);
	for (const item of EXAMPLE_PROMPTS) {
		assert.ok(item.prompt.length > 10);
		assert.doesNotMatch(`${item.label} ${item.prompt} ${item.detail}`, /[\u2013\u2014]/);
	}
});
