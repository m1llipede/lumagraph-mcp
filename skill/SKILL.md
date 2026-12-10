---
name: lumagraph-mcp
description: Control Lumagraph Desktop live via MCP (node presets, parameter sweeps, layer-by-layer bypass reveals, raw/FX split wipe, clean fullscreen toggle, 1-click clip recording, display routing, and PNG capture).
---

# Lumagraph MCP Automation Skill

Use the `lumagraph-mcp` tools to automate Lumagraph Desktop (`127.0.0.1:5712`) for live performances, preset showcases, and automated social/marketing video production.

## Workflow

1. **Check connection first**:
   - Call `lumagraph_health` before issuing commands. If `ready` is false, launch Lumagraph Desktop and wait a moment for the graph to initialize.
2. **Pin to the desired monitor cleanly**:
   - Call `lumagraph_set_display` with `{ display: "primary", fullscreen: true }` to place Lumagraph fullscreen on the primary laptop monitor.
3. **Layer-by-layer effect reveals for demo videos**:
   - Call `lumagraph_load_preset` with `{ name, loadMedia: true }`, then wait roughly 2 seconds for shaders and video textures to settle.
   - Use `lumagraph_set_bypass_all_fx({ bypassed: true })` to strip back to clean source footage, then enable effect nodes sequentially with `lumagraph_toggle_node_bypass({ nodeId, enabled: true })`.
   - Or glide the split comparison with `lumagraph_animate_split_wipe({ from: 0.15, to: 0.85, durationMs: 2200 })`.
4. **Pure visual capture vs node UI capture**:
   - Call `lumagraph_screenshot` with `{ outputPath }` while `isFullscreen` is false to show the Hairline 2 node workspace over live visuals.
   - Call `lumagraph_set_fullscreen({ enabled: true })` to hide 100% of UI chrome before capturing clean output screenshots or starting `lumagraph_clip_record`.
5. **Cleanup**:
   - Exit pure fullscreen (`lumagraph_set_fullscreen({ enabled: false })`) and disable temporary split wipes or global bypasses once capture finishes.
