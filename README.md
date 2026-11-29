# dsh-comfyui

**English**

<p align="center">
  <img src="logo.png" width="480" alt="dsh-comfyui logo" />
</p>

<h1 align="center">dsh-comfyui</h1>

<p align="center">Let the DeepSeek Harness agent smartly drive a local or remote ComfyUI to generate anything. Comes with workflow and asset management panels and skill-pack management. Companion skill and same-origin media proxy included.</p>

<p align="center">
  <a href="https://www.npmjs.com/package/dsh-comfyui"><img src="https://img.shields.io/npm/v/dsh-comfyui" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/dsh-comfyui"><img src="https://img.shields.io/npm/dm/dsh-comfyui" alt="npm downloads" /></a>
  <img src="https://img.shields.io/npm/l/dsh-comfyui" alt="license" />
</p>

> **Version pairing (pick the right dsh before installing, otherwise dshmarket shows a risk banner)**:
>
> | dsh-comfyui | Paired DeepSeek Harness | Notes |
> | --- | --- | --- |
> | **0.5.x-en (this fork)** | same range as 0.5.x | English-default fork of 0.5.5 - install from this repo, not npm: `dsh plugin --profile web add github:DeepNeuralNerd/dsh-comfyui` (approve the git build script when the plugin manager asks) |
> | **0.5.x (latest, `latest` tag)** | **>= 0.1.2, < 0.3** (incl. 0.1.5 / 0.1.6 / 0.1.7 / 0.2.x prereleases) | From 0.5.3 the settings page works with dsh 0.1.7's settings model (saves apply live, no restart); from 0.5.5 it supports dsh 0.2.x |
> | **0.3.x (beta line, `beta` tag)** | **0.1.1** | On older dsh versions stay on the 0.3.x line |
>
> Install: `dsh plugin --profile web add dsh-comfyui` (latest 0.5.x) / `dsh plugin --profile web add dsh-comfyui@beta` (0.3.x for older hosts).

## Features

### Agent tools

The agent drives ComfyUI directly - no manual canvas work:

- `comfyui_workflow` - **the main entry**: to generate content, `list` first and pick a workflow from the library, then `run` (run by id + parameter overrides; misspelled keys are rejected, unpassed parameters use their defaults). `list` also carries the server address, local ComfyUI directories, load-area media and each workflow's parameter inventory; `skill` reads one workflow's skill pack on demand; `refresh` recomputes the parameter snapshot; `batch` runs a parameter sweep (`sweep: { parameter: [values...] }`, cartesian product, default cap 12 combinations via `max_images`) - each combination is queued as its own background job, ideal for seed trials and prompt comparisons in one call. If the server is missing a custom-node class the error names the class and points at ComfyUI Manager instead of echoing raw 400 JSON. `mode: "sync"` waits for the result; `mode: "async"` runs a background job (strongly recommended for video/audio) - after submitting, the agent ends its turn and the host wakes it when the job completes. When generation finishes, the agent pastes the Markdown media references from the result into its reply (identical for sync, async and PTC mode) with one sentence on what was generated; inline players appear automatically below video/audio links.
- `comfyui_skill` - read/write a workflow's skill pack (`list` / `read` / `write` / `append` / `mkdir` / `rename` / `delete` / `enable` / `require`); the agent can write hard-won lessons back into the pack and reuse them across sessions.
- `comfyui_object_info` + `comfyui_run` - **secondary**, for hand-written workflows only (a temporary test, or creating a workflow for this machine): check nodes and available models with `comfyui_object_info` first, write the API JSON by hand, test it with `comfyui_run`. Once it works, save it into the library via "New workflow" in the panel.

### UI panel

A right-docked panel with three tabs:

- **Workflows** - the runnable workflow library (create / edit / run / delete / import `.json`, tag classification + dropdown filter); supports **preset export / import**: pack the selected workflows (all selected by default; rows with a skill pack are flagged) together with parameters and skill packs into a `.zip` preset package; the post-export receipt shows the actual list of packed workflows, file name, size and warnings; **drag a preset package into the dialog** (or pick the file) to analyze the whole package and import selectively - skill packs are restored intact and completely (packages with thousands of files are fine), always created as new workflows without overwriting the existing library; automatically detects graph workflows saved on the ComfyUI side and supports **extracting** them into runnable workflows (when a canvas holds several independent flows, choose whole / per-component / main flow).
- **Assets** - every generated result (cards show workflow name and file name), preview, download, delete on hover (also removes the file from the ComfyUI output directory).
- **Queue** - live queue + history shown in five states, with delete / interrupt / re-run / clear / free-memory actions; jobs submitted by the plugin show a progress bar and preview.

Clicking the "ComfyUI Panel" button in the session header probes the backend-to-ComfyUI connection automatically: when unreachable the panel stays collapsed (the button is not highlighted) and a page-top notice explains the concrete reason, suggesting to start the local ComfyUI (make sure the backend can detect its port) or to check the remote server address in Settings; when reachable it stays quiet, briefly showing "connection OK" only on the down-to-up transition.

<p align="center"><img src="images/panel.png" width="70%" alt="Main panel: Workflows / Assets / Queue" title="Main panel: Workflows / Assets / Queue" /></p>

### Load area (media loader)

The media loader at the top of the Workflows tab, modeled on ComfyUI's LoadImage node: visual picking of images / videos / audio (with inline playback), paste upload, multiple slots. Filled slots automatically feed the workflow's loader parameters that were not explicitly set - **the agent never guesses file names**; when `width`/`height` are not passed, the source image's resolution is matched automatically. Uploads are deduplicated and named by content hash.

The `loadArea` field of `comfyui_workflow list` exposes the slot count and contents to the agent.

### Workflow skill packs (an instruction manual for the agent)

A parameter inventory can only tell the agent "which knobs exist", not "what this workflow is good at and where it breaks". Complex workflows can carry a **skill pack** (enable it via the "Skill pack" button on a workflow card in the panel):

```
<dataDir>/skills/<workflow>/
  SKILL.md          # main document: when to use / key parameters / caveats
  references/       # reference docs: style collections, troubleshooting notes
  assets/           # reference images and other media (previewable in the panel)
```

- **Three-level disclosure on demand, no standing context cost**: `comfyui_workflow list` shows one summary line -> after picking a workflow, `action: skill` fetches the body -> a specific references file is read only when the body names it. Dozens of workflows each with a full doc set still cost just one summary line per day of chatting.
- **Edited in the panel**: file list + editor on the left/right, import (auto-bucketed by extension), custom sub-directories, image preview, and moving the whole pack directory to another disk or sync drive (`Skill pack directory` in Settings).
- **The agent can write too**: the `comfyui_skill` tool lets the agent browse/author packs - when it steps on a pitfall it `append`s to SKILL.md, and the next session reuses the lesson directly.
- **Required reading before runs**: tick "Read before running", and after that a `run` in a session that has not read the pack is refused with a prompt to read it first.

### Media proxy and settings

Generated files are served by file name through a same-origin route (`/comfyui/media`) and do not depend on ComfyUI's in-memory history - old results still open after a ComfyUI restart or a cleared history. The browser never touches ComfyUI directly: no CORS, no mixed content, no API key shipped to the client.

The DH settings page gains a "ComfyUI" section: server address, API-key environment-variable name, local ComfyUI directories, media access base, connection test, and interface-language switch - saves apply live, no `cordis.yml` edits.

## Install

```sh
# web profile
dsh plugin --profile web add dsh-comfyui
# desktop profile
dsh plugin --profile desktop add dsh-comfyui
```

After restarting the app: the panel entry appears in the sidebar, the settings page gains the "ComfyUI" section, and the agent immediately gets all tools and the companion skill.

## Usage

Just tell the agent, for example:

- "Draw a red cat with ComfyUI"
- "Turn this picture into cyberpunk style"
- "Convert the anime image in the load area to a photoreal portrait, same resolution as the original"
- "Generate a 5-second clip: a city at sunset"
- "Run my Krea-Afterlight workflow I saved in ComfyUI earlier" (if that canvas has not been extracted yet, the agent will ask you to press **Extract** in the panel first)

For a remote ComfyUI behind an authenticating proxy, provide the key via the credential store or the environment variable named by `apiKeyEnv` (default `COMFYUI_API_KEY`); it is never sent to the browser.

## Configuration

The `comfyui` section in `cordis.yml` (most of it editable in the settings page):

| Key | Default | Description |
| --- | --- | --- |
| `baseUrl` | `http://127.0.0.1:8188` | ComfyUI server address |
| `apiKeyEnv` | `COMFYUI_API_KEY` | Environment variable / credential name for the optional API key |
| `dataDir` | *(DSH data dir)* | Where the workflow library and asset index live |
| `comfyuiDirs` | `[]` | Local ComfyUI install directories (multiple allowed); the agent uses them to locate models, custom nodes, TTS voice libraries |
| `outputDir` | `''` (auto-inferred) | ComfyUI output directory (used to locate files when deleting assets) |
| `mediaHost` | `''` (auto-detected) | External base URL for generated media |
| `skillsDir` | `''` (defaults to `dataDir/skills`) | Skill-pack root (absolute path; may live on a sync drive or in a repo) |

## Requirements

- DeepSeek Harness (`web` / `desktop` profile)
- A running [ComfyUI](https://github.com/comfystack/ComfyUI) server (default `http://127.0.0.1:8188`)

## License

MIT