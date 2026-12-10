#!/usr/bin/env node
import http from 'node:http';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';

const BASE_URL = (process.env.LUMAGRAPH_CONTROL_URL || 'http://127.0.0.1:5712').replace(/\/+$/, '');

async function requestBridge(path, opts = {}) {
  const controller = new AbortController();
  const timeoutMs = opts.timeoutMs || 35000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: opts.method || 'GET',
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { data = { raw: text }; }
    if (!res.ok) {
      throw new Error(data?.error || `Lumagraph bridge returned HTTP ${res.status}`);
    }
    return data;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error(`Timed out connecting to Lumagraph at ${BASE_URL} after ${timeoutMs}ms.`);
    }
    if (/ECONNREFUSED|fetch failed/i.test(err?.message || '')) {
      throw new Error(`Lumagraph Desktop is not reachable at ${BASE_URL}. Launch Lumagraph Desktop first and retry.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function sendCmd(action, params = {}, timeoutMs = 35000) {
  const data = await requestBridge('/cmd', {
    method: 'POST',
    body: { action, params },
    timeoutMs,
  });
  if (data && data.ok === false) {
    throw new Error(data.error || `Lumagraph command "${action}" failed`);
  }
  return data;
}

function jsonText(obj) {
  return { content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }] };
}

function createLumagraphServer() {
  const server = new McpServer({
    name: 'lumagraph-mcp',
    version: '1.0.0',
  });

  server.registerTool('lumagraph_health', {
    description: 'Check whether Lumagraph Desktop is running and ready for AI automation commands.',
  }, async () => jsonText(await requestBridge('/health')));

  server.registerTool('lumagraph_get_state', {
    description: 'Read active Lumagraph preset, fullscreen/background state, split wipe, recorder state, and all active nodes with their parameters.',
  }, async () => jsonText(await sendCmd('get_state')));

  server.registerTool('lumagraph_list_presets', {
    description: 'List all built-in and saved Lumagraph node presets.',
  }, async () => jsonText(await sendCmd('list_presets')));

  server.registerTool('lumagraph_load_preset', {
    description: 'Load a named Lumagraph preset graph and optionally switch input media to the preset bundled video.',
    inputSchema: {
      name: z.string().min(1).describe('Preset name from lumagraph_list_presets'),
      loadMedia: z.boolean().optional().describe('Load preset source video/media too (default true)'),
    },
  }, async ({ name, loadMedia }) => jsonText(await sendCmd('load_preset', { name, loadMedia: loadMedia !== false })));

  server.registerTool('lumagraph_set_node_param', {
    description: 'Set any numeric parameter on a node (matched by node ID, effect ID, or node label).',
    inputSchema: {
      node: z.string().min(1).describe('Node id, effectId (e.g. optical-feedback, datamosh), or label'),
      param: z.string().min(1).describe('Parameter key on that node (check lumagraph_get_state)'),
      value: z.number().describe('Numeric value to apply'),
    },
  }, async ({ node, param, value }) => jsonText(await sendCmd('set_node_param', { node, param, value })));

  server.registerTool('lumagraph_animate_node_param', {
    description: 'Smoothly animate a numeric node parameter over durationMs for recorded showcase sweeps.',
    inputSchema: {
      node: z.string().min(1).describe('Node id, effectId, or label'),
      param: z.string().min(1).describe('Parameter key on that node'),
      from: z.number().optional().describe('Optional start value (defaults to current parameter value)'),
      to: z.number().describe('Target end value'),
      durationMs: z.number().int().min(100).max(30000).optional().describe('Animation duration in milliseconds (default 1500)'),
    },
  }, async ({ node, param, from, to, durationMs }) => jsonText(
    await sendCmd('animate_node_param', { node, param, from, to, durationMs }, (durationMs || 1500) + 10000),
  ));

  server.registerTool('lumagraph_toggle_node_bypass', {
    description: 'Enable or bypass an individual effect node for layer-by-layer demo reveals.',
    inputSchema: {
      node: z.string().min(1).describe('Node id, effectId, or label'),
      enabled: z.boolean().optional().describe('True to enable, false to bypass; omit to toggle'),
    },
  }, async ({ node, enabled }) => jsonText(await sendCmd('toggle_node_bypass', { node, enabled })));

  server.registerTool('lumagraph_set_bypass_all_fx', {
    description: 'Bypass or restore every active effect node at once (same as TopBar BYPASS FX / FX OFF).',
    inputSchema: {
      bypassed: z.boolean().optional().describe('True to bypass all effects, false to restore; omit to toggle'),
    },
  }, async ({ bypassed }) => jsonText(await sendCmd('set_bypass_all_fx', { bypassed })));

  server.registerTool('lumagraph_set_split_wipe', {
    description: 'Turn the before/after Raw vs FX split wipe on or off and set its divider ratio.',
    inputSchema: {
      enabled: z.boolean().describe('True to enable split wipe, false to turn off'),
      ratio: z.number().min(0.05).max(0.95).optional().describe('Divider X ratio from 0.05 to 0.95'),
    },
  }, async ({ enabled, ratio }) => jsonText(await sendCmd('set_split_wipe', { enabled, ratio })));

  server.registerTool('lumagraph_animate_split_wipe', {
    description: 'Smoothly glide the Raw vs FX split wipe across the output canvas for demo videos.',
    inputSchema: {
      from: z.number().min(0.05).max(0.95).optional().describe('Starting ratio (default 0.15)'),
      to: z.number().min(0.05).max(0.95).optional().describe('Ending ratio (default 0.85)'),
      durationMs: z.number().int().min(200).max(30000).optional().describe('Sweep duration in ms (default 2000)'),
      keepOpen: z.boolean().optional().describe('Keep split wipe visible at end (default true)'),
    },
  }, async (args) => jsonText(
    await sendCmd('animate_split_wipe', args, (args.durationMs || 2000) + 10000),
  ));

  server.registerTool('lumagraph_set_fullscreen', {
    description: 'Toggle pure UI-free fullscreen mode (same as pressing F) so zero controls appear over the visual output.',
    inputSchema: {
      enabled: z.boolean().describe('True for pure UI-free output, false to show workspace UI'),
    },
  }, async ({ enabled }) => jsonText(await sendCmd('set_fullscreen', { enabled })));

  server.registerTool('lumagraph_set_show_output', {
    description: 'Show or hide the live visual background behind the node graph (BG toggle).',
    inputSchema: {
      enabled: z.boolean().describe('True to show live visual output behind nodes, false for dark grid'),
    },
  }, async ({ enabled }) => jsonText(await sendCmd('set_show_output', { enabled })));

  server.registerTool('lumagraph_set_display', {
    description: 'Move Lumagraph to the primary laptop screen ("primary") or another display index and toggle native fullscreen.',
    inputSchema: {
      display: z.union([z.literal('primary'), z.number().int().min(0)]).optional().describe('"primary" for main laptop screen, or zero-based display index'),
      fullscreen: z.boolean().optional().describe('True to enter native OS fullscreen on that display'),
    },
  }, async (args) => jsonText(await sendCmd('set_display', args)));

  server.registerTool('lumagraph_clip_record', {
    description: 'Control Lumagraph built-in 1-click social clip recorder (16:9 or 9:16 with optional corner tag).',
    inputSchema: {
      command: z.enum(['start', 'stop', 'status']).describe('Recorder action'),
      aspect: z.enum(['16:9', '9:16']).optional().describe('Video aspect ratio'),
      tag: z.boolean().optional().describe('Show corner credit tag'),
    },
  }, async (args) => jsonText(await sendCmd('clip_record', args)));

  server.registerTool('lumagraph_screenshot', {
    description: 'Capture a PNG screenshot of the live Lumagraph window, optionally saving directly to outputPath.',
    inputSchema: {
      outputPath: z.string().optional().describe('Optional file path to save the PNG on disk'),
      includeImage: z.boolean().optional().describe('Return image content block to the model (default true when outputPath is omitted)'),
    },
  }, async ({ outputPath, includeImage }) => {
    const wantImage = includeImage ?? !outputPath;
    const res = await sendCmd('screenshot', { outputPath, includeBase64: wantImage });
    const content = [{ type: 'text', text: JSON.stringify({ ok: res.ok, path: res.path, width: res.width, height: res.height }) }];
    if (wantImage && res.base64) {
      content.push({ type: 'image', data: res.base64, mimeType: 'image/png' });
    }
    return { content };
  });

  return server;
}

async function runHttp(port) {
  const srv = http.createServer(async (req, res) => {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath !== '/mcp') {
      res.statusCode = 404;
      res.end('Not found');
      return;
    }
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    const mcp = createLumagraphServer();
    res.on('close', () => {
      try { transport.close(); } catch {}
      try { mcp.close(); } catch {}
    });
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  });
  srv.listen(port, '127.0.0.1', () => {
    console.error(`[lumagraph-mcp] Streamable HTTP listening on http://127.0.0.1:${port}/mcp`);
  });
}

async function main() {
  const httpIdx = process.argv.indexOf('--http');
  if (httpIdx !== -1) {
    const rawPort = process.argv[httpIdx + 1];
    const port = rawPort && /^\d+$/.test(rawPort) ? parseInt(rawPort, 10) : parseInt(process.env.MCP_HTTP_PORT || '5722', 10);
    await runHttp(port);
    return;
  }
  const server = createLumagraphServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[lumagraph-mcp] Fatal error:', err);
  process.exit(1);
});
