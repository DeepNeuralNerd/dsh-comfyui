# awesome-dsh-plugin listing materials

This document holds the materials for listing dsh-comfyui on [awesome-dsh-plugin](https://awesome-dsh-plugin.com) (which then flows automatically into the dshmarket). After publishing the npm package and creating the GitHub repository, submit the entry below in the site's format.

## Suggested entry (English)

```markdown
- [dsh-comfyui](https://github.com/fandc520/dsh-comfyui) — Let the DeepSeek Harness agent smartly drive a local or remote ComfyUI to generate anything: agent tools (`comfyui_workflow`, `comfyui_skill`, plus `comfyui_object_info` / `comfyui_run` for hand-written workflows), workflow/asset/queue panel with graph extract (whole/per component/main flow), load-area media loader, per-workflow skill packs, a companion skill and a same-origin media proxy. `dsh plugin --profile web add dsh-comfyui` (web) / `dsh plugin --profile desktop add dsh-comfyui` (desktop)
```

## Suggested entry (Chinese, if the site supports it)

```markdown
- [dsh-comfyui](https://github.com/fandc520/dsh-comfyui) — 让 DeepSeek Harness 的 Agent 智能驱动本地或远程 ComfyUI 生成任何内容：Agent 工具（`comfyui_workflow` / `comfyui_skill`，以及用于手写工作流的 `comfyui_object_info` / `comfyui_run`）、工作流/资产/队列面板（图工作流提取：整体/按分量/主流程）、加载区媒体加载器、工作流技能包挂载、配套 skill 与同源媒体代理。`dsh plugin --profile web add dsh-comfyui`（web）/ `dsh plugin --profile desktop add dsh-comfyui`（desktop）
```

## Pre-release checklist

- [x] Before `npm publish`, verify `npm pack --dry-run` contents: `lib/`, `client/client.js`, `cordis.patch.yml`, both READMEs, LICENSE, package.json
- [x] Create the public GitHub repository and push `D:\dsh-comfyui` (`lib/`, `client/`, `node_modules/` already in `.gitignore`) — done: `fandc520/dsh-comfyui` (SSH: `git@github.com:fandc520/dsh-comfyui.git`)
- [x] Put the repository URL into the `repository` field of package.json (done: `git+https://github.com/fandc520/dsh-comfyui.git`)
- [ ] Submit the entry per the awesome-dsh-plugin contribution guide (usually one line added to its list file + a PR)
- [ ] After merge, dshmarket indexes it automatically within about a day
- [ ] Real-environment smoke: start ComfyUI (default 127.0.0.1:8188), press "Extract" on a ComfyUI-side graph workflow in the panel (verifying per-component splitting of multi-component graphs) and run the extracted flow; then have the agent run a text-to-image workflow from the library via `comfyui_workflow` and check media card rendering and downloads

## dshmarket indexing notes

dshmarket indexes community plugins automatically from the awesome-dsh-plugin list (sync within about a day). The plugin package itself must satisfy:

- `dsh.bundle.patch` points at a `cordis.patch.yml` that inserts a line (done)
- `dsh.client.platform: 'web'` + the client bundle name matches the line id (done)
- Optional peer `@deepseek-ai/dsh-settings` (for the settings page, done)