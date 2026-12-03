import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const tooling = resolve(process.env.MCP_TOOLS_DIR ?? '/tmp/hoopknowledge-mcp');
const require = createRequire(join(tooling, 'package.json'));
const { Client } = await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/index.js')));
const { StdioClientTransport } = await import(pathToFileURL(require.resolve('@modelcontextprotocol/sdk/client/stdio.js')));

export async function connect() {
  const output = resolve(process.env.MCP_OUTPUT_DIR ?? '/tmp/hoopknowledge-browser-checks');
  mkdirSync(output, { recursive: true });
  const client = new Client({ name: 'hoopknowledge-local-qa', version: '1.0' });
  const args = ['--headless', '--isolated', '--output-dir=' + output];
  if (process.env.CHROMIUM_PATH) args.push('--executable-path=' + process.env.CHROMIUM_PATH);
  const transport = new StdioClientTransport({
    command: join(tooling, 'node_modules', '.bin', 'playwright-mcp'),
    args,
    stderr: 'inherit'
  });
  await client.connect(transport);
  return client;
}

export async function call(client, name, args = {}) {
  const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 90000 });
  const messages = result.content.filter(item => item.type === 'text').map(item => item.text).join('\n');
  if (result.isError) throw new Error(messages);
  return messages;
}

export function localOrigin(fallback) {
  const origin = new URL(process.env.HOOPKNOWLEDGE_TEST_ORIGIN ?? fallback);
  if (!['localhost', '127.0.0.1'].includes(origin.hostname) || origin.protocol !== 'http:') {
    throw new Error('Gameplay QA requires an isolated local frontend and API.');
  }
  return origin.origin;
}
