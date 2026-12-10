# Lumagraph MCP Server (`@playoptix/lumagraph-mcp`)

Model Context Protocol (MCP) server for controlling the **Lumagraph** node-based live visual effects engine from AI assistants, automation scripts, and video capture pipelines.

Supports both standard `stdio` transport (default for Claude, Antigravity, Cursor) and modern Streamable HTTP (`--http`, MCP v2 transport) over `127.0.0.1`.

## How It Connects

Lumagraph Desktop exposes a local control bridge strictly bound to `127.0.0.1:5712` (override via `LUMAGRAPH_CONTROL_PORT`). Launch Lumagraph Desktop, then connect any MCP client to this server to switch presets, animate node parameters, bypass effects layer by layer, wipe raw vs FX output, toggle pure UI-free fullscreen, record social clips, control monitor placement, and capture screenshots.

Download Lumagraph Desktop releases directly from GitHub:
https://github.com/m1llipede/Lumagraph-Releases

Official website:
https://lumagraphvideo.com/

## Quick Start

```bash
git clone https://github.com/m1llipede/lumagraph-mcp.git
cd lumagraph-mcp
npm install
```

### Claude / Antigravity / Cursor (`stdio`)

Add to your MCP configuration:

```json
{
  "mcpServers": {
    "lumagraph-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/lumagraph-mcp/src/index.mjs"]
    }
  }
}
```

### Streamable HTTP Mode

```bash
node src/index.mjs --http 5722
# Serves MCP endpoint at http://127.0.0.1:5722/mcp
```

## Tools

- `lumagraph_health`: Check whether Lumagraph Desktop is running and ready for commands.
- `lumagraph_get_state`: Read active preset, fullscreen/output state, split wipe state, and all active nodes with their parameters.
- `lumagraph_list_presets`: List all saved and built-in node presets.
- `lumagraph_load_preset`: Load any preset by name (and optionally load its bundled source clip).
- `lumagraph_set_node_param`: Set any numeric parameter on a node by ID, effect ID, or label.
- `lumagraph_animate_node_param`: Smoothly sweep a node parameter over `durationMs` for live visual demos.
- `lumagraph_toggle_node_bypass`: Enable or bypass an individual effect node for layer-by-layer reveals.
- `lumagraph_set_bypass_all_fx`: Bypass or restore every active effect node at once (same as TopBar `BYPASS FX`).
- `lumagraph_set_split_wipe`: Turn the before/after raw/FX wipe on or off at any position (`0.05` to `0.95`).
- `lumagraph_animate_split_wipe`: Smoothly glide the raw/FX wipe across the frame.
- `lumagraph_set_fullscreen`: Hide or show 100% of Lumagraph's UI (equivalent to pressing `F`) for pure output capture.
- `lumagraph_set_show_output`: Toggle the live background visual output behind the node workspace (`BG`).
- `lumagraph_set_display`: Move Lumagraph to `primary` (laptop screen) or another monitor index and toggle native fullscreen.
- `lumagraph_clip_record`: Start, stop, or inspect the built-in `16:9` or `9:16` clip recorder.
- `lumagraph_screenshot`: Capture the current Lumagraph window as a PNG (optionally saving directly to disk).

## Companion Agent Skill

Copy `skill/SKILL.md` into your agent skills folder as `lumagraph-mcp/SKILL.md` so assistants follow best practices when automating node presets, layer-by-layer reveals, and clean fullscreen recordings.

## License

MIT
