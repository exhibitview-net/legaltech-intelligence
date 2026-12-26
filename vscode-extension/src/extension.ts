import * as vscode from 'vscode';
import {
	DOCS_URL,
	EXAMPLE_PROMPTS,
	PROVIDER_ID,
	SETTING_CONNECTION,
	SETTING_SECTION,
	getServerConfig,
} from './server';

/** What activate() returns. The tests use it to check the server definition. */
export interface ExhibitViewApi {
	provideMcpServerDefinitions(): vscode.McpServerDefinition[];
}

function readConnectionSetting(): unknown {
	return vscode.workspace.getConfiguration(SETTING_SECTION).get(SETTING_CONNECTION);
}

/** Builds the one MCP server definition this extension contributes. */
export function createServerDefinitions(mode: unknown, version: string | undefined): vscode.McpServerDefinition[] {
	const config = getServerConfig(mode);
	return [new vscode.McpHttpServerDefinition(config.label, vscode.Uri.parse(config.url), {}, version)];
}

export function activate(context: vscode.ExtensionContext): ExhibitViewApi {
	const version: string | undefined = context.extension.packageJSON?.version;
	const didChange = new vscode.EventEmitter<void>();
	context.subscriptions.push(didChange);

	const provideMcpServerDefinitions = () => createServerDefinitions(readConnectionSetting(), version);

	context.subscriptions.push(
		vscode.lm.registerMcpServerDefinitionProvider(PROVIDER_ID, {
			onDidChangeMcpServerDefinitions: didChange.event,
			provideMcpServerDefinitions,
		}),
	);

	context.subscriptions.push(
		vscode.workspace.onDidChangeConfiguration((event) => {
			if (event.affectsConfiguration(`${SETTING_SECTION}.${SETTING_CONNECTION}`)) {
				didChange.fire();
			}
		}),
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('exhibitview.openDocs', () => {
			return vscode.env.openExternal(vscode.Uri.parse(DOCS_URL));
		}),
	);

	context.subscriptions.push(
		vscode.commands.registerCommand('exhibitview.askExample', async () => {
			const picked = await vscode.window.showQuickPick(
				EXAMPLE_PROMPTS.map((item) => ({ label: item.label, description: item.prompt, detail: `Uses ${item.detail}`, prompt: item.prompt })),
				{ title: 'Ask an example legaltech question', placeHolder: 'Pick a question to place in Chat (agent mode)', matchOnDescription: true },
			);
			if (!picked) {
				return;
			}
			try {
				await vscode.commands.executeCommand('workbench.action.chat.open', {
					query: picked.prompt,
					isPartialQuery: true,
					mode: 'agent',
				});
			} catch {
				await vscode.env.clipboard.writeText(picked.prompt);
				vscode.window.showInformationMessage('Chat is not available here, so the question was copied to your clipboard.');
			}
		}),
	);

	return { provideMcpServerDefinitions };
}

export function deactivate(): void {
	// Nothing to clean up beyond context.subscriptions.
}
