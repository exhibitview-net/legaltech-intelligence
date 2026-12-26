// Plain data and helpers with no dependency on the vscode module, so they can
// be unit tested with Node alone.

export type ConnectionMode = 'public' | 'oauth';

export const PROVIDER_ID = 'exhibitview.legaltechIntelligence';
export const SERVER_LABEL = 'ExhibitView Legaltech Intelligence';
export const SETTING_SECTION = 'exhibitview';
export const SETTING_CONNECTION = 'connection';

export const PUBLIC_URL = 'https://mcp.exhibitview.net/public/mcp';
export const OAUTH_URL = 'https://mcp.exhibitview.net/mcp/oauth';
export const DOCS_URL = 'https://mcp.exhibitview.net/';
export const TOOLS_URL = 'https://mcp.exhibitview.net/tools';
export const USAGE_URL = 'https://mcp.exhibitview.net/usage';

export interface ServerConfig {
	label: string;
	url: string;
	mode: ConnectionMode;
}

/** Turns any setting value into a known connection mode. Unknown values fall back to public. */
export function normalizeMode(value: unknown): ConnectionMode {
	return value === 'oauth' ? 'oauth' : 'public';
}

/** The server definition the extension hands to VS Code for a connection mode. */
export function getServerConfig(mode: unknown): ServerConfig {
	const normalized = normalizeMode(mode);
	return {
		label: SERVER_LABEL,
		url: normalized === 'oauth' ? OAUTH_URL : PUBLIC_URL,
		mode: normalized,
	};
}

export interface ExamplePrompt {
	label: string;
	detail: string;
	prompt: string;
}

/** Example questions taken from the public docs at https://mcp.exhibitview.net/. */
export const EXAMPLE_PROMPTS: readonly ExamplePrompt[] = [
	{
		label: 'Recent funding rounds',
		detail: 'search_transactions',
		prompt: 'Which legaltech companies raised money in December 2026? Include source links.',
	},
	{
		label: 'One company, raised and bought',
		detail: 'resolve_company, get_company_history',
		prompt: 'What has Harvey raised in 2026, and what has it acquired?',
	},
	{
		label: 'What a buyer acquired',
		detail: 'search_transactions',
		prompt: 'Which companies did Legora acquire this year?',
	},
	{
		label: 'Funding by month',
		detail: 'summarize_activity',
		prompt: 'Summarize legaltech funding by month, keeping currencies separate.',
	},
	{
		label: 'Acquisition count for a month',
		detail: 'summarize_activity',
		prompt: 'How many legaltech acquisitions were announced in October 2026?',
	},
	{
		label: 'Conferences in Europe',
		detail: 'search_events',
		prompt: 'Which legal tech conferences are in Europe in the first half of 2027?',
	},
	{
		label: 'How sure are the event dates',
		detail: 'get_event',
		prompt: 'How reliable are the Legalweek 2027 dates?',
	},
];
