/**
 * The dsh-comfyui companion skill: canvas analysis and graph→API extraction
 * rules for the model, registered through `ctx.skills.register` (runtime
 * skill, rank 250 — user/project skills can override it).
 */

export const COMFYUI_SKILL = {
  name: 'dsh-comfyui-workflows',
  source: 'runtime',
  description:
    '用 ComfyUI 生成图片/视频/音频（文生图、图生图、文生视频、语音等）的入口：第一步用 comfyui_workflow list 挑库里的工作流再 run。也负责工作流管理：区分“图工作流”（ComfyUI 端保存的画布，衍生主题）与“API 工作流”（可执行，运行主题），分析画布中的多个独立流程（连通分量），以及图→API 提取的规则与面板操作引导。也包含本机环境（用户 ComfyUI 目录）与 TTS-Audio-Suite 音色库的快速查询/快照刷新方案。处理 comfyui_workflow、需要定位用户 ComfyUI 文件/音色库，或用户要求运行 ComfyUI 端保存的工作流时加载。',
  whenToUse:
    '用户要用 ComfyUI 生成任何内容时（先 list 再 run）；用户要求运行/管理 ComfyUI 中保存的工作流，或 comfyui_workflow list 显示未提取的图工作流时；需要判断一个画布是否包含多个独立流程、或解释为何某个工作流无法直接运行时；需要查询 TTS-Audio-Suite 音色库、刷新已存工作流的音色参数快照、或定位用户本机 ComfyUI 目录时；或 comfyui_workflow list 里某个工作流带“技能包”标记、需要在运行前读取它时。',
  content: `# dsh-comfyui 工作流管理

## 生成内容：第一步永远是 comfyui_workflow list

用户要生成任何内容（图片、视频、音频，文生图、图生图、TTS 等）时：

1. **先调用 \`comfyui_workflow action: list\`**，按名称、描述、标签挑出合适的工作流。库里的工作流是用户为这台服务器配好的，模型和节点都可用。
2. 有技能包的先 \`action: skill { id }\` 读一遍，然后 \`comfyui_workflow run { id, parameters }\`（细节见「运行工作流的正确流程」）。
3. \`comfyui_object_info\` 和 \`comfyui_run\` **不是生成入口**，只用于手写工作流（见下一节）。库里有合适的工作流就不要用它们。
4. 能直接调用工具就直接调用（对话里才会显示生成卡片）；当前环境只能在 run_code 里调用时也可以，照返回值里的 \`report\` 字段做。

## 手写工作流（次要：临时测试，或按本机环境新建工作流）

库里没有合适的工作流、需要临时测试，或要为本机环境新建一个工作流时才用，步骤固定：

1. **查环境**：\`comfyui_object_info { filter }\` 查节点类名、输入项和加载器里实际可选的模型文件名（如 \`filter: "Loader"\`）。
2. **手写 API JSON**：节点 id → \`{ class_type, inputs }\`，连线写成 \`["节点id字符串", 输出槽位]\`，模型名只用第 1 步查到的。
3. **运行测试**：\`comfyui_run { workflow }\`，报错就按错误信息改 JSON 再跑。

测通后如果要长期用，告诉用户在面板里「新建工作流」粘贴这份 JSON 存进库，之后走 list → run。

## 两个工作流主题

本插件把 ComfyUI 工作流分成两个主题：

- **图工作流（衍生主题）**：用户在 ComfyUI 画布上保存的 UI 图（nodes/links/widgets），是"源"。不能直接运行。一个图可能包含**多个互相独立的流程**。
- **API 工作流（运行主题）**：可执行的 API 格式 prompt，是"运行单元"。从图里**提取（extract）**出来，或用户直接粘贴导入。运行必须用 API 工作流。

comfyui_workflow 的 \`action: list\` 会同时返回：插件库中的 API 工作流（\`workflows\`）和 ComfyUI 端保存的图工作流（\`comfyuiWorkflows\`，带 \`extracted\` 与 \`derived\` 派生列表）。

## 本机环境（先看这里，不要反复问用户）

- \`comfyui_workflow action: list\` 每次都会返回 \`env\` 字段：\`baseUrl\`（ComfyUI 服务器地址）与 \`comfyuiDirs\`（用户在设置页"ComfyUI 目录"配置的安装目录，可多个——目录映射/多实例/便携版）。**需要知道服务器地址，或要定位用户 ComfyUI 的文件（models、自定义节点、音色库、输出目录等都在这下面）时，先跑一次 list 读 env**。每次调用都取最新值，设置页改完立刻生效。
- \`comfyuiDirs\` 为空 = 未配置：先询问用户，或探测常见位置（\`C:\\ComfyUI\`、\`D:\\ComfyUI\`、ComfyUI 桌面版 \`...\\ComfyUI-Installs\\ComfyUI\\ComfyUI\`）。以下所有 \`{comfyuiDir}\` 都代指 env.comfyuiDirs 里的每个目录。

## TTS-Audio-Suite 音色库查询（先刷新快照，再查询；不用翻插件源码）

TTS-Audio-Suite（\`{comfyuiDir}/custom_nodes/tts_audio_suite\`）的"🎭 Character Voices"（类名 \`CharacterVoicesNode\`）节点用 \`voice_name\` 下拉选音色。音色相关的数据有**两份，都会过期**：TTS 自己的进程缓存（影响下拉与 object_info 的 COMBO），与 dsh-comfyui 存的工作流参数快照（\`~/.dsh/data/dsh-comfyui/workflows.json\` 里每个参数保存时拷贝的 \`options\` / \`numberKind\` / min/max/step，之后**不再自动更新**）。**正确流程：先刷新，再查询**——只查询不刷新，拿到的列表和快照可能不一致，新音色会被运行前校验拒绝。

**第 1 步：刷新**（新音色 / 节点定义变更后做一次）：

- **\`comfyui_workflow action: refresh { id: "<工作流id>" }\`**（一个 id 一个）一步做两件事：①强制 TTS-Audio-Suite 重扫音色库（\`?refresh=1\`，失效进程缓存，让 object_info 的 COMBO 用上新列表）②读最新 object_info，把该工作流所有参数的 options / numberKind / min/max/step 更新并**存回快照**。只动从 object_info 派生的字段：参数集合（含用户在面板手加的高级参数）与默认值原样保留。返回 \`changed\` 列出实际变了的参数名；无变化的不动。刷完 \`action: list\` 就能看到新选项。
- **其他插件/程序要刷新**：同源路由 \`POST /comfyui/workflows/refresh-params\`，body \`{ "id": "<工作流id>" }\`，返回 \`{ ok, parameters, changed }\`。设计音色成功后自动调一次即可，不需要重新保存工作流。
- 不刷新的后果：新音色的 key 不在旧 options 里，\`action: run\` 传它会被运行前校验拒绝（"parameter ... is not one of the allowed options"）——**这是快照过期，不是音色库没刷新**。\`voice_name\` 下拉不受影响（读取时实时查 object_info），面板里立刻能看到新音色。
- 注意区分：单独打 \`?refresh=1\`（或让用户在 ComfyUI 画布按 R）只重扫 **TTS 的进程缓存**，**不会**更新已存工作流的快照；要让快照跟上必须用 \`action: refresh\` / refresh-params 刷新对应工作流。

**第 2 步：查询**（刷新后拿当前列表 / 元数据 / 试听）：

1. **HTTP 查询（首选，ComfyUI 正在运行时）**——插件在 ComfyUI 服务器上挂了音色库接口，返回的就是下拉里的完整 key 列表（第一个是 \`"none"\`，表示"不用音色、直接传音频"）：
   - PowerShell：\`Invoke-RestMethod "{baseUrl}/api/tts-audio-suite/voice-library"\`
   - curl：\`curl -s "{baseUrl}/api/tts-audio-suite/voice-library"\`
   - \`{baseUrl}\` 换成 env.baseUrl。跳过第 1 步时也可以在 URL 末尾加 \`?refresh=1\` 强制 TTS 重扫（只影响 TTS 缓存，不动快照）。
   - 单条元数据：\`{baseUrl}/api/tts-audio-suite/voice-info?voice_name=<key>\`；试听音频：\`{baseUrl}/api/tts-audio-suite/voice-preview?voice_name=<key>\`。
2. **文件系统查询（要音色文件名/路径时）**——音色库目录（按优先级）：
   - \`{comfyuiDir}/models/voices\`（主力，新音色放这里）
   - \`{comfyuiDir}/models/TTS/voices\`
   - \`{comfyuiDir}/custom_nodes/tts_audio_suite/voices_examples/\`（插件自带示例）
   - \`{comfyuiDir}/extra_model_paths.yaml\` 里 \`voices:\` 映射的额外目录（ComfyUI 目录可以映射，这些目录都要算进去）。
   - 列举音色（PowerShell）：\`Get-ChildItem "{comfyuiDir}\\models\\voices" -Recurse -File | Where-Object { $_.Extension -match '\\.(wav|mp3|flac|ogg)$' }\`

**规则**：一个音色 = 音频文件（.wav/.mp3/.flac/.ogg/.m4a/.aac）+ 同名参考文本（\`同名.reference.txt\` 优先，其次 \`同名.txt\`，内容非空），**两者齐备**才会出现在 \`voice_name\` 下拉与 HTTP 接口里。下拉 key 是相对路径（如 \`voices_examples/xxx.wav\`、\`TTS/voices/xxx.wav\`、\`subdir/voice.wav\`），填工作流参数时直接用这个 key，不要自造。新增音色：把音频 + 同名 txt 拷进 \`{comfyuiDir}/models/voices\`，再走第 1 步刷新即可。

## 画布分析规则（判断一个图是不是"多个工作流"）

1. **groups（视觉分组）只是矩形**，title + bounding box，没有任何执行语义。不要把它当工作流边界。
2. **Fast Groups Bypasser (rgthree) 的激活状态不序列化**，但被 bypass 的组里的节点 \`mode: 4\` 是可靠信号——转换/提取时这些节点**自动跳过**（即保存时未激活的区块不会进入任何运行工作流）。
3. **可执行单元 = 连通分量**（按 links 连通的激活节点集合）。悬空单节点（Markdown、Fast Groups Bypasser、未连接的 Primitive 等 UI-only/未使用节点）自动忽略。
4. 判定：
   - **1 个连通分量** → 一个完整工作流（多个组只是它的功能块），直接提取即可。
   - **多个连通分量** → 画布上躺着多个独立流程（用户可能只是放一起测试）。**不要自作主张**，把选择权交给用户（面板提取选项）：整体（合成一个，运行时全部执行）/ 按分量提取（推荐，每个独立流程一个运行工作流）/ 只拆主流程（最大分量，通常是当前测试区块）。面板的提取选项会先展示分析报告（各分量的节点数、所在组）。
5. 用户说"跑我在 ComfyUI 里保存的 X"时：若 list 显示该图 \`extracted: false\`，**先告诉用户需要到面板里"提取"它**（说明可选择整体/按分量/主流程），不要尝试用图本身运行；若已提取，用 \`derived\` 里的 libraryId 运行。

## 图 → API 提取的技术规则

- **节点 id 引用必须是字符串**：\`[String(节点id), 输出槽位]\`。服务器按字符串键做字典查找（execution.py validate_inputs），数字引用会 KeyError。
- **widget 顺序取图节点自身 \`inputs\` 数组**（含 \`widget.name\` 的条目按数组序），而不是 object_info 顺序：它包含动态子 widget（如 TextGenerate 的 sampling_mode.temperature）且**被链接的 widget 仍占据 widgets_values 位置**。object_info 只用于在 INT 输入后插入 \`control_after_generate\`。
- **\`control_after_generate\` 占位**：名为 \`seed\`/\`noise_seed\` 的 INT（或 object_info 显式声明 \`control_after_generate\`）前面端会渲染生成后控制下拉，其值占据 widgets_values 一个槽位但无 API 输入——提取时消费该值但不写入工作流，否则后续 widget 全部错位（如 TTS-Audio-Suite 的 seed 后跟 "fixed"）。
- **对象型 widgets_values**（如 VHS_VideoCombine）按名取值，跳过内部状态（\`videopreview\` 等带 \`hidden\` 的对象）。
- **Reroute 与 bypass（mode 4）节点直通**：输出跟随其第一条有连线的输入。
- **虚拟节点先改线再转换**（分析与转换共用同一规则）：KJNodes \`SetNode\`/\`GetNode\` 按名称配对——\`GetNode\` 的输出接到同名 \`SetNode\` 的上游（同名多个时取 \`order\` 小于它的最大者），找不到对应 \`SetNode\` 的消费端保持未连接；rgthree \`Mute / Bypass Relay\`/\`Repeater\` 的连线只传播静音/绕过状态、不传数据，直接丢弃（状态已保存在各节点的 \`mode\` 里）。
- **DynamicCombo V3 保持扁平**：主输入的值是所选 option key 字符串，子控件以 \`主名.子名\` 平铺（如 \`codec: "auto"\`），不要包成 \`{ key, inputs }\`——服务端会自己重组，包起来反而匹配不上，节点在 execute 时报缺参数。
- **子图（subgraph）实例不支持**：遇到请让用户在 ComfyUI 里把子图转换回普通节点后再提取。
- **未注册的 UI-only 节点**：若是 \`Primitive*\` 内联其第一个 widget 值；有输出被使用且非 Primitive → 报错。
- **输出槽位越界**（保存图里 SaveImage 声称 2 个输出但服务端只有 1 个）→ 断开该引用并给警告。
- **必需输入缺失**（required 里没有、且非 lazy/template 类型）→ 明确报错（源图本身断线），不产出"能转但跑不起来"的工作流。\`COMFY_AUTOGROW_V3\`/带 \`template\`/带 \`lazy\` 的输入豁免。
- 提取的每个运行工作流都会先被 \`POST /prompt\` 校验（nodeErrors 必须为空）才算成功。

## 可调参数（运行传参）

- 每个运行工作流带一组**可调参数**：提取时自动识别 提示词（文本输入）、分辨率（EmptyLatentImage 宽高）、步数（KSampler.steps）、种子（KSampler.seed，默认每次随机）、时长（duration/length/frames）、宽高比（aspect_ratio）、加载节点（LoadImage/LoadVideo/LoadAudio 的图片/视频/音频文件，值填服务器上的文件名，用户在面板可拖拽上传）。识别是**通用规则**（对象信息里的 upload 标记/文件列表），不针对具体节点；像 MiniMaxH3 综合加载（media_state JSON）这类通用规则识别不到的输入，让用户在面板"高级参数"里手动添加——值若形如媒体 JSON 数组，会自动拆成 \`media_1/media_2/...\` 参考位（值填子目录文件名，空字符串 = 移除该参考位）。cfg/denoise 与模型选择不在其中，保持工作流原样。用户可在面板"编辑工作流"里改默认值/随机开关，或添加高级参数（任意节点输入）。
- \`action: list\` 输出每个工作流的 \`parameters\` 字段就是结构化参数清单（\`name\` 是英文参数名、\`label\` 是中文含义、\`default\` 是默认值、\`random\` 表示是否每次随机、\`numberKind\` 是数字参数的类型（\`int\` 只接受整数，传小数会四舍五入；\`float\` 可传小数如 cfg 7.5、denoise 0.6；没有该字段表示类型未知，按小数传即可）、\`options\` 是下拉选项列表、\`upload\` 表示加载节点上传类型），用之前先看它。带 \`options\` 的参数必须从选项里取值（加载节点可从文件列表选，也可提示用户拖拽上传新文件）。
- 运行时可传 \`parameters\` 覆盖：\`{"prompt": "新提示词", "seed": 42, "width": 1024}\`。显式传值优先于默认；seed 类参数不传时按工作流设置随机（每次不同）。**参数名必须用清单里的英文 \`name\`**（prompt/seed/width/height/steps/duration/aspect_ratio），不要自造；带 \`options\` 的参数传值必须落在选项内，否则会报错。\`aspect_ratio\` 这类联动参数：只传它时 \`size\` 会自动跟随新比例的默认尺寸（如 9:16 → 768×1376），也可显式传 \`size\` 覆盖。

## 加载区与上传（给用户）

- 工作流库页面（运行主题）**最底部**有一个"**加载区**"（类似 ComfyUI 的 LoadImage 节点）：由若干**加载位**组成（只有一个时铺满面板，多个时等宽排列），点击任一加载位打开选择窗口——顶部"全部 / 已导入 / 已生成"导航条 + 右侧粘贴/点击上传区，下面是瀑布流列表。用户可用"添加加载区"增加加载位，鼠标悬停加载位右上角的 × 删除该位，选择窗口第一格的"空"用于清空该位但保留它。
- **已导入** = ComfyUI input 目录里可被加载节点使用的图像/视频/音频；**已生成** = 之前工作流产出的结果（output，选中时自动复制进 input）；**全部** = 两者合并。选择窗口里视频与音频可直接播放试听。
- 粘贴/上传新图 → 自动上传 → 列表刷新出现该图；点击文件名 → 放入该加载位并关闭窗口（像素尺寸在**上传时**自动记录并显示在大图下方；历史旧图若无记录则不显示尺寸、也不参与尺寸匹配）。
- **默认源素材**：加载区里已放入素材的加载位会按顺序填进工作流里**未显式传值**的加载参数——第 1 个加载位 → 第 1 个图片参数，第 2 个 → 第 2 个，视频/音频参数各自取同类型的加载位；显式传值永远优先，没有对应加载位的参数保持工作流原值。\`comfyui_workflow action: list\` 的输出里有 \`loadArea\`（\`slots\` 加载位数、\`loaded\` 已放入素材数、\`items\` 文件清单），**要知道用户加载了几个素材就看它**，不要反复问用户。聊天消息里出现 \`[已上传图片: 文件名]\` 标记同理：文件已由"贴图"按钮上传到 ComfyUI 的 input 目录，直接可用；文件名带 \`subfolder/\` 前缀的按原样传。
- **尺寸自动匹配**：面板上传/加载时插件会记录图片像素尺寸。图生图 run 时如果**没显式传 width/height**，插件自动用源图分辨率作为输出尺寸（显式传值优先）。加载区大图下方会显示选中图的尺寸（如 \`1024×768\`）。
- **命名与去重**：上传文件按内容哈希命名（\`原名_短哈希.ext\`，如 \`image_3f9a2b1c0d.png\`），同一张图重复上传会直接复用已有文件（不会产生 \`image(1).png\` 之类的重复文件）。
- 选中"已生成"的图后，插件会自动把它从 output 复制到 input 目录（同名），保证加载节点可用。

## 工作流技能包（谁写的、什么时候读）

有些工作流参数多、坑多，或者带一整套风格提示。这类工作流可以挂一个**技能包**：一份 \`SKILL.md\`（适用场景 / 关键参数 / 注意事项）加上若干子目录（\`references/\` \`scripts/\` \`assets/\` \`templates/\` \`agents/\` …，也可以自定义目录名，只有一层），存在技能包目录 \`skills/<目录名>/\` 下。用户在面板里写，**你也可以用 \`comfyui_skill\` 工具自己写**（见下）。

涉及**两个工具**，别弄混作用域：

- **\`comfyui_workflow\`（工作流工具）**：管"工作流库"这一层。\`action: list\` 列出**整个工作流库**（所有 API 工作流 + ComfyUI 端图工作流 + 加载区 + env），**它不是技能包列表**——挂了技能包的工作流只是多一行 \`技能包: <摘要>\`（含文件数与是否必读），正文不进来。\`action: skill { id }\` 取**某一个**工作流的 \`SKILL.md\` 正文。**没有"列出所有工作流技能包"的命令**：发现靠 list 的一行摘要，详情必须按 id 单独查。
- **\`comfyui_skill\`（技能包工具）**：管"某个技能包内部"这一层。每个动作都要带 \`workflow_id\`，只操作**那一个**工作流的技能包。它的 \`action: list\` 是看那个技能包的内部结构（文件/子目录/大小），**不是**"全库技能包一览"。

技能包**不常驻对话**，按需分三步取用，别跳步也别提前全读：

1. \`comfyui_workflow action: list\` 里，挂了技能包的工作流会多出一行 \`技能包: <摘要>\`（必读的写作 \`技能包（运行前必读）\`）。这是你唯一的线索，只有一句话。
2. 决定要用这个工作流之后、运行之前，\`comfyui_workflow action: skill { id: "<工作流id>" }\` 取回 \`SKILL.md\` 正文和技能包的**绝对目录**。返回体是 \`<skill_content>\` 块，照着里面的指示做。
3. 正文里点名某个参考文档（如 \`references/styles.md\`）时，才用文件读取工具按「Base directory + 相对路径」去打开它。\`assets/\` 里可能有参考图（png/jpg 等），同样按需读取（用能读图的文件工具）。**不要**一上来就把整个目录读一遍——分文件存放就是为了让你只取需要的那一份。

规则：
- **「运行前必读」是个布尔开关**：在面板技能包编辑器里勾选，或 \`comfyui_skill action: require { workflow_id, required: true }\` 设置（\`false\` 关掉）。它**只拦 \`action: run\` 这一条路径**：本会话没读过该工作流的技能包就调 \`action: run\`，会被直接拒绝，报错里指明先跑 \`action: skill { id }\`；\`list\` / \`skill\` / \`get\` / \`refresh\` 都不受影响。
- **拦截粒度是「会话 × 工作流」**：读过一次即解除——\`action: skill\`，或 \`comfyui_skill action: read\` 读到 \`SKILL.md\`，都算读过；之后同一会话内 run 不再拦。**换一个新会话会重新拦**（拦截状态记在当前 Agent 会话上，不跨会话、不跨工作流），所以另一个会话的 Agent 跑同一工作流时仍要先读一遍。
- 技能包是**用户为这个工作流写的**，优先级高于你的通用经验：它和本 skill 的通用规则冲突时，以技能包为准。
- 没有 \`技能包:\` 那行的工作流就是没挂，别去猜也别调 \`action: skill\`（会报"没有技能包"）——想给它建一个就用 \`comfyui_skill action: enable\`。

### 自己维护技能包（\`comfyui_skill\` 工具）

技能包不是只读的：\`comfyui_skill\` 让你查看并编写某个工作流的技能包，每个动作都带 \`workflow_id\`。逐个动作：

- \`list\` —— 看这个技能包的内部结构：文件清单（含字节大小）、子目录（含空目录）、摘要、是否必读、绝对目录。技能包已存在才能看（没挂会报"没有技能包"）。
- \`read { path }\` —— 读一个文件（如 \`references/styles.md\`）；超过 40k 字符会截断并标记。读到 \`SKILL.md\` 与 \`comfyui_workflow action: skill\` 一样解除必读拦截。
- \`write { path, content }\` —— **创建或整体覆盖**一个文件。已存在的文件被 write 会丢掉原内容：新建、或写自己刚建的文件才用它；给已有文件加内容用 \`append\`。写 \`SKILL.md\` 时带 \`summary\` 参数会更新 list 里那行摘要。
- \`append { path, content }\` —— 追加到文件末尾（自动空行分隔），不动已有内容。踩坑结论、补充说明用这个。
- \`mkdir { name }\` —— 建一层子目录（\`references\` / \`scripts\` / \`templates\` …可自定义，字母/数字/汉字/下划线/连字符）。先 mkdir 再 write 进去，比直接 write \`目录/文件\` 更稳。
- \`rename { path, to }\` —— 改名/移动。\`to\` 是裸文件名 = 同目录改名；\`to\` 带 \`子目录/\` 前缀 = 挪到那个目录。\`SKILL.md\` 不能改名。
- \`delete { path }\` —— 删一个文件。\`SKILL.md\` 不能删；整包销毁没有对应动作，那是用户在面板上的决定。
- \`enable\` —— **给没有技能包的工作流建一个**：建目录 + 写骨架 \`SKILL.md\`（自动列出该工作流全部可调参数名占位）。**创建只有这一条路**：其他所有动作都要求技能包已存在，没挂技能包时 \`write\` / \`mkdir\` / \`read\` 等都会报"没有技能包"。
- \`require { required: true/false }\` —— 开关「运行前必读」，与面板勾选是同一个布尔值，见上文规则。

什么时候写：
- **跑完一个工作流、踩到了坑**（某个参数组合失败、某个音色不存在、视频必须 async 之类），用 \`append\` 把结论追加进 \`SKILL.md\` 的注意事项，或写进 \`references/\` 下的专题文件。下一次（换个会话也一样）就不用重新踩。
- **总结出了成套的可复用内容**（风格提示词合集、模板、参数配方），\`mkdir\` 一个目录（如 \`templates/\` 或 \`prompts/\`）再 \`write\` 进去，然后在 \`SKILL.md\` 里列一行指向它。
- **工作流还没有技能包**但你判断它值得有：\`action: enable\` 会建好目录并写入一份骨架（自动列出全部可调参数名），往里填内容即可，别整体覆盖骨架。

写作要求：
- \`SKILL.md\` **整份都会进上下文**，所以它只放"怎么选、怎么填、哪里会翻车"和一张指向其他文件的目录。成体系的长内容一律拆进子目录，让后来的自己按需去读。
- 写 \`SKILL.md\` 时带上 \`summary\` 参数（一句话，说明这个工作流什么时候用）——这句话就是 list 里那唯一的一行线索。
- 只写你**验证过**的结论，不要把猜测写成事实；技能包会被后续所有会话当作权威。
- 用户手写的内容不要随意重写或删除，优先用 \`append\` 追加。销毁整个技能包没有对应动作，那是用户在面板上的决定。

## 运行工作流的正确流程（省 token）

1. **list 了解**：\`comfyui_workflow list\` 看每个工作流的名称、描述、**标签**（图生图/文生图/文生视频/图生视频/参考生视频/文生音频/参考生音频等，可自定义）和 \`parameters\` 参数清单（含含义 label 和默认值），挑出符合当前场景的工作流。面板上可点标签筛选工作流列表。
2. **有技能包就先读**：list 里某个工作流带 \`技能包:\` 那一行，说明用户为它写了专属说明书（适用场景、参数怎么填、哪些环节会翻车）。选中它之后、运行之前，先 \`comfyui_workflow action: skill { id }\` 把正文读进来并照着做。标注「运行前必读」的，不读会被 run 直接拒绝。没有这行的工作流跳过本步。
3. **参数决策**：只依据清单里的参数（键名用英文名），选择/覆盖适合的值——**不需要查看工作流内部结构**。
4. **run 直接调用**：\`comfyui_workflow run { id, parameters: {...} }\`。插件直接从库里取该工作流的 JSON 提交给 ComfyUI，你**只传参数覆盖值，绝不自己输出或复制完整工作流 JSON**（那会浪费大量 token）。
   - **参数**：键名与 list 完全一致（写错会被拒绝）；未传的参数使用默认值。提示词类参数按用户需求填写，未明确时据需求自行发挥。
   - **视频/音频工作流一律 \`mode: "async"\`**：生成要几分钟，sync 会等待超时中断（报 generation aborted）。async 立即返回 job id，**启动后不要阻塞等待**（不要对返回的 job 用 wait: true 卡住，也不要 sleep/轮询）：告诉用户正在生成，**直接结束本轮回复**；有其他独立的事可以先做完再结束。后台任务完成时系统会发通知唤醒你，到时调用一次 job_output（不 wait）收集结果。
   - **结果就是最终结果，地址已经带好**：不要再查状态，也不要去查资产、history 或拼接 URL。
   - **生成完毕后的统一做法**（sync、async 的 job_output、run_code 都一样）：用一句话告诉用户生成了什么（依据结果里的「Prompt used」），然后把结果给出的 Markdown 行**原样贴进回复**（图片是 \`![image 1](url)\`，视频/音频是链接）——这是用户看到结果的地方。
   - 图片生成可 sync（通常 <1 分钟）；若不确定输出类型，也用 async。
- \`action: get\` 只在**诊断/检查**工作流内容时使用（它会输出完整 JSON、占用大量 token），它**不是运行路径**。

## 面板操作引导（转告用户）

- 面板"ComfyUI 端保存"分区列出每个图工作流：未提取显示"未提取"，已提取显示派生出的运行工作流列表。
- 点**提取**：单分量直接拆；多分量弹出选项（分析报告 + 整体/按分量/主流程）。也可点**查看**看节点清单和 JSON。
- 用户也可以不经过图，直接在插件库"新建工作流"粘贴 API JSON（或选择 .json 文件）作为运行工作流导入。
- 工具栏"导出预设 / 导入预设"：导出把选中的运行工作流连同参数与技能包打包成一个 .zip 预设包；导入选中包内的工作流后**创建为新工作流**（重名自动加"（导入）"后缀），不会覆盖库里已有的工作流，技能包一并还原（超限文件会跳过并提示）。用户要换机 / 备份 / 分享工作流时引导用这对按钮。
`,
}

/**
 * English variant of the companion skill (this fork's default). Same contract,
 * same name and rank; only the wording is English. COMFYUI_SKILL above stays
 * the upstream Chinese text for reference and for anyone who prefers it.
 */
export const COMFYUI_SKILL_EN = {
  name: 'dsh-comfyui-workflows',
  source: 'runtime',
  description: 'Entry point for generating images/video/audio with ComfyUI (text-to-image, image-to-image, text-to-video, TTS, etc.): first use comfyui_workflow list to pick a saved workflow, then run it. Also covers workflow management: distinguishing graph workflows (canvases saved on the ComfyUI server, derivative items) from API workflows (runnable items), analyzing multiple independent flows (connected components) inside one canvas, and the graph-to-API extraction rules plus panel-operation guidance. Includes quick lookups for the local environment (user ComfyUI directories) and the TTS-Audio-Suite voice library, and refreshing workflow parameter snapshots. Load when handling comfyui_workflow, when locating user ComfyUI files or the voice library, or when the user asks to run a workflow saved in ComfyUI.',
  whenToUse: 'When the user wants to generate anything with ComfyUI (list first, then run); when the user asks to run or manage workflows saved in ComfyUI, or comfyui_workflow list shows graph workflows that are not extracted yet; when deciding whether one canvas contains multiple independent flows, or explaining why a workflow cannot run directly; when querying the TTS-Audio-Suite voice library or refreshing a saved workflow\u2019s voice-parameter snapshot, or locating the user\u2019s local ComfyUI directory; or when a workflow in comfyui_workflow list carries a skill-pack marker that must be read before running.',
  content: `# dsh-comfyui Workflow Management

## Generating content: the first step is always comfyui_workflow list

When the user wants to generate anything (image, video, audio - text-to-image, image-to-image, TTS, etc.):

1. **Call \`comfyui_workflow action: list\` first** and pick a suitable workflow by name, description and tags. Library workflows were set up by the user for this server; their models and nodes are available.
2. If a workflow has a skill pack, read it first with \`action: skill { id }\`, then \`comfyui_workflow run { id, parameters }\` (details in "The correct workflow-run flow" below).
3. \`comfyui_object_info\` and \`comfyui_run\` are **not the generation entry points**; they are only for hand-written workflows (next section). Do not use them when the library has a suitable workflow.
4. Call tools directly when you can (the generation card only shows in the conversation); calling from run_code also works - follow the \`report\` field of the return value.

## Hand-written workflows (secondary: quick tests, or building a workflow for this machine)

Only when the library has no suitable workflow, for a quick test, or when creating a new workflow for this environment. Fixed steps:

1. **Check the environment**: \`comfyui_object_info { filter }\` for node class names, inputs and the model file names the loaders actually offer (e.g. \`filter: "Loader"\`).
2. **Hand-write the API JSON**: node id -> \`{ class_type, inputs }\`; links as \`["nodeIdString", outputSlot]\`; use only model names found in step 1.
3. **Run a test**: \`comfyui_run { workflow }\`; on an error, fix the JSON per the message and re-run.

If the result should stay usable long-term, tell the user to use "New workflow" in the panel and paste this JSON into the library; afterwards use list -> run.

## The two workflow categories

This plugin splits ComfyUI workflows into two categories:

- **Graph workflows (derivative items)**: UI graphs (nodes/links/widgets) the user saved on the ComfyUI canvas - the "source". They cannot run directly. One graph may contain **several independent flows**.
- **API workflows (runnable items)**: executable API-format prompts - the "run units". They are **extracted** from graphs, or pasted/imported directly by the user. Runs must use API workflows.

\`comfyui_workflow action: list\` returns both: API workflows from the plugin library (\`workflows\`) and graph workflows saved on the ComfyUI server (\`comfyuiWorkflows\`, with \`extracted\` and \`derived\` lists).

## Local environment (look here first; do not keep asking the user)

- \`comfyui_workflow action: list\` always returns an \`env\` field: \`baseUrl\` (ComfyUI server address) and \`comfyuiDirs\` (the install directories the user configured under "ComfyUI directories" in settings; several are allowed - directory mappings, multiple instances, portable installs). **When you need the server address, or must locate files in the user\u2019s ComfyUI (models, custom nodes, voice library, output dir - all under these), run list once and read env.** Each call returns current values; changes made in the settings page apply immediately.
- Empty \`comfyuiDirs\` = not configured: ask the user, or probe common locations (\`C:\\ComfyUI\`, \`D:\\ComfyUI\`, the ComfyUI desktop install \`...\\ComfyUI-Installs\\ComfyUI\\ComfyUI\`). Below, \`{comfyuiDir}\` means each directory in env.comfyuiDirs.

## TTS-Audio-Suite voice library (refresh the snapshot first, then query; no plugin source digging needed)

The "🎭 Character Voices" node (class \`CharacterVoicesNode\`) of TTS-Audio-Suite (\`{comfyuiDir}/custom_nodes/tts_audio_suite\`) picks voices via the \`voice_name\` dropdown. Voice data exists in **two copies, both of which go stale**: TTS\u2019s own in-process cache (drives the dropdown and the object_info COMBO), and the parameter snapshot dsh-comfyui stores with each saved workflow (the \`options\` / \`numberKind\` / min/max/step copied into \`~/.dsh/data/dsh-comfyui/workflows.json\` at save time, **never auto-updated afterwards**). **Correct order: refresh first, then query** - querying without refreshing can return mismatched lists, and a new voice will be rejected by pre-run validation.

**Step 1: refresh** (once after new voices / node-definition changes):

- **\`comfyui_workflow action: refresh { id: "<workflow id>" }\`** (one id at a time) does two things: (1) forces TTS-Audio-Suite to rescan the voice library (\`?refresh=1\`, invalidating the process cache so object_info\u2019s COMBO sees the new list); (2) reads the latest object_info and updates and **saves back** every parameter\u2019s options / numberKind / min/max/step for that workflow. Only object_info-derived fields change: the parameter set (including advanced parameters the user added manually in the panel) and default values are preserved. The return lists \`changed\` parameter names; unchanged ones are untouched. After refreshing, \`action: list\` shows the new options.
- **Other plugins/programs refresh via**: the same-origin route \`POST /comfyui/workflows/refresh-params\`, body \`{ "id": "<workflow id>" }\`, returning \`{ ok, parameters, changed }\`. Calling it once after successfully designing a voice is enough; no need to re-save the workflow.
- Consequence of not refreshing: the new voice\u2019s key is missing from the stale options, so passing it to \`action: run\` is rejected by pre-run validation ("parameter ... is not one of the allowed options") - **that is a stale snapshot, not an unrefreshed voice library**. The \`voice_name\` dropdown is unaffected (it queries object_info live) and shows new voices immediately in the panel.
- Keep them apart: hitting \`?refresh=1\` alone (or having the user press R on the ComfyUI canvas) only rescans **TTS\u2019s process cache**; it does **not** update saved workflow snapshots. To bring snapshots along, use \`action: refresh\` / refresh-params for the affected workflow.

**Step 2: query** (after refreshing, get the current list / metadata / preview):

1. **HTTP query (preferred while ComfyUI is running)** - the plugin mounts voice-library endpoints on the ComfyUI server that return the full dropdown key list (the first entry is \`"none"\`, meaning "no voice, pass audio directly"):
   - PowerShell: \`Invoke-RestMethod "{baseUrl}/api/tts-audio-suite/voice-library"\`
   - curl: \`curl -s "{baseUrl}/api/tts-audio-suite/voice-library"\`
   - Replace \`{baseUrl}\` with env.baseUrl. If you skipped step 1, you may append \`?refresh=1\` to force a TTS rescan (affects only the TTS cache, not snapshots).
   - Single metadata: \`{baseUrl}/api/tts-audio-suite/voice-info?voice_name=<key>\`; preview audio: \`{baseUrl}/api/tts-audio-suite/voice-preview?voice_name=<key>\`.
2. **File-system query (when you need voice file names/paths)** - voice-library directories (by priority):
   - \`{comfyuiDir}/models/voices\` (primary; put new voices here)
   - \`{comfyuiDir}/models/TTS/voices\`
   - \`{comfyuiDir}/custom_nodes/tts_audio_suite/voices_examples/\` (plugin examples)
   - Extra directories mapped under \`voices:\` in \`{comfyuiDir}/extra_model_paths.yaml\` (ComfyUI directories can be mapped; count all of them).
   - Listing voices (PowerShell): \`Get-ChildItem "{comfyuiDir}\\models\\voices" -Recurse -File | Where-Object { $_.Extension -match "\\.(wav|mp3|flac|ogg)$" }\`

**Rule**: one voice = an audio file (.wav/.mp3/.flac/.ogg/.m4a/.aac) + a same-named reference text (\`<name>.reference.txt\` preferred, else \`<name>.txt\`, non-empty). **Only when both exist** does it appear in the \`voice_name\` dropdown and the HTTP endpoints. Dropdown keys are relative paths (e.g. \`voices_examples/xxx.wav\`, \`TTS/voices/xxx.wav\`, \`subdir/voice.wav\`); use this key exactly in workflow parameters - never invent one. To add a voice: copy the audio + same-named txt into \`{comfyuiDir}/models/voices\`, then run the refresh in step 1.

## Canvas analysis rules (deciding whether one graph is "multiple workflows")

1. **groups (visual grouping) are just rectangles** - title + bounding box, no execution semantics. Do not treat them as workflow boundaries.
2. **Fast Groups Bypasser (rgthree) activation state is not serialized**, but nodes inside bypassed groups carry \`mode: 4\`, a reliable signal - convert/extract **automatically skips** them (sections inactive at save time enter no runnable workflow).
3. **A runnable unit = a connected component** (the set of active nodes connected via links). Dangling single nodes (Markdown, Fast Groups Bypasser, unconnected Primitives and other UI-only/unused nodes) are ignored automatically.
4. Verdict:
   - **1 connected component** -> one complete workflow (multiple groups are just its functional blocks); extract as-is.
   - **Multiple connected components** -> the canvas holds several independent flows (the user may have placed them together just for testing). **Do not decide unilaterally**; give the choice to the user (panel extraction options): whole (merge into one; runs all) / per-component extraction (recommended; one runnable workflow per independent flow) / main flow only (largest component, usually the section under test). The panel\u2019s extraction dialog first shows the analysis report (node counts per component, groups involved).
5. When the user says "run X that I saved in ComfyUI": if list shows that graph \`extracted: false\`, **first tell the user to "extract" it in the panel** (explain the whole/per-component/main-flow choice); do not try running the graph itself. If already extracted, run the libraryId in \`derived\`.

## Technical rules for graph -> API extraction

- **Node id references must be strings**: \`[String(nodeId), outputSlot]\`. The server does dictionary lookups by string key (execution.py validate_inputs); numeric references throw KeyError.
- **Widget order comes from the graph node\u2019s own \`inputs\` array** (entries with \`widget.name\`, in array order), not from object_info order: it includes dynamic child widgets (e.g. TextGenerate\u2019s sampling_mode.temperature) and **linked widgets still occupy a widgets_values position**. object_info is only used to insert \`control_after_generate\` after INT inputs.
- **\`control_after_generate\` placeholder**: for INT inputs named \`seed\`/\`noise_seed\` (or object_info explicitly declaring \`control_after_generate\`), the front-end renders a generate-after-control dropdown whose value occupies one widgets_values slot but has no API input - extraction consumes the value but writes nothing to the workflow; otherwise every following widget shifts (e.g. TTS-Audio-Suite has "fixed" after seed).
- **Object-valued widgets_values** (e.g. VHS_VideoCombine): take values by name; skip internal state (objects carrying \`hidden\`, such as \`videopreview\`).
- **Reroute and bypass (mode 4) nodes pass through**: output follows their first connected input.
- **Virtual nodes: rewire first, then convert** (analysis and conversion share this rule): KJNodes \`SetNode\`/\`GetNode\` pair by name - a \`GetNode\` output connects to the upstream same-named \`SetNode\` (when several share the name, take the one with the largest \`order\` smaller than the GetNode\u2019s); consumer ends with no matching \`SetNode\` stay unconnected; rgthree \`Mute / Bypass Relay\`/\`Repeater\` links only propagate mute/bypass state, not data - drop them (the state is already stored in each node\u2019s \`mode\`).
- **DynamicCombo V3 stays flat**: the main input\u2019s value is the selected option key string; sub-controls are flattened as \`main.sub\` (e.g. \`codec: "auto"\`). Do not wrap into \`{ key, inputs }\` - the server reassembles it itself, and wrapping makes it fail to match, causing missing-parameter errors at execute.
- **Subgraph instances are not supported**: ask the user to convert the subgraph back to regular nodes in ComfyUI before extracting.
- **Unregistered UI-only nodes**: for \`Primitive*\`, inline its first widget value; if a node\u2019s output is used and it is not a Primitive -> error.
- **Output-slot overflow** (a saved graph claims 2 outputs for SaveImage but the server has 1) -> drop that reference and warn.
- **Missing required inputs** (not in required, and not lazy/template types) -> hard error (the source graph itself is broken); never emit a workflow that "converts but cannot run". Inputs with \`COMFY_AUTOGROW_V3\`/\`template\`/\`lazy\` are exempt.
- Every extracted runnable workflow is validated via \`POST /prompt\` first (nodeErrors must be empty) to count as successful.

## Tunable parameters (pass at run time)

- Each runnable workflow carries a set of **tunable parameters**: at extraction, prompts (text inputs), resolution (EmptyLatentImage width/height), steps (KSampler.steps), seed (KSampler.seed, random per run by default), duration (duration/length/frames), aspect ratio (aspect_ratio), and loader nodes (LoadImage/LoadVideo/LoadAudio image/video/audio files - values are file names on the server; users can drag-and-drop uploads in the panel) are recognized by **generic rules** (upload flags/file lists in object info), not for specific nodes. Inputs generic rules miss - like MiniMaxH3 composite loading (media_state JSON) - let the user add them under "Advanced parameters" in the panel; values shaped like a media JSON array split automatically into \`media_1/media_2/...\` reference slots (values are sub-directory file names; an empty string removes that slot). cfg/denoise and model choices are not included; workflows keep them as-is. Users can change defaults/random toggles or add advanced parameters (any node input) under "Edit workflow" in the panel.
- The \`parameters\` field of each workflow in \`action: list\` output is the structured parameter list (\`name\` is the English parameter name, \`label\` the human meaning, \`default\` the default value, \`random\` whether it randomizes each run, \`numberKind\` the numeric type (\`int\` accepts integers only, decimals are rounded; \`float\` accepts decimals like cfg 7.5, denoise 0.6; absent means unknown type, pass decimals freely), \`options\` the dropdown option list, \`upload\` the loader upload type). Read it before use. Parameters with \`options\` must take values from the options (loaders may also prompt the user to drag-drop a new file).
- At run time you may pass \`parameters\` to override: \`{"prompt": "new prompt", "seed": 42, "width": 1024}\`. Explicit values win over defaults; seed-like parameters randomize per the workflow setting when not passed. **Parameter names must use the English \`name\` from the list** (prompt/seed/width/height/steps/duration/aspect_ratio) - never invent; values for parameters with \`options\` must be inside the options or the run errors. Linked parameters like \`aspect_ratio\`: passing it alone makes \`size\` follow the new ratio\u2019s default size (e.g. 9:16 -> 768x1376); you may also pass \`size\` explicitly to override.

## Load area and uploads (for the user)

- At the **bottom** of the workflow-library page (runnable items) there is a "**Load area**" (like ComfyUI\u2019s LoadImage node): several **load slots** (one slot fills the panel; several lay out equally). Clicking any slot opens the picker - a top "All / Imported / Generated" navigation bar plus a paste/click upload zone on the right, with a masonry list below. Users add slots with "Add load slot", delete one via the x at a slot\u2019s top-right on hover, and the picker\u2019s first "empty" cell clears a slot while keeping it.
- **Imported** = images/videos/audio in the ComfyUI input directory usable by loader nodes; **Generated** = results of earlier workflow runs (output; selecting one auto-copies it into input); **All** = both merged. Videos and audio play directly in the picker.
- Paste/upload a new image -> auto-upload -> it appears in the list; click a file name -> it fills the slot and the picker closes (pixel size is recorded **at upload time** and shown under the large preview; older images without a record show no size and take no part in size matching).
- **Default source material**: filled load slots fill the workflow\u2019s loader parameters **not passed explicitly**, in order - slot 1 -> the 1st image parameter, slot 2 -> the 2nd, video/audio parameters each take same-type slots; explicit values always win; parameters without a matching slot keep the workflow\u2019s own values. \`comfyui_workflow action: list\` output includes \`loadArea\` (\`slots\` count, \`loaded\` count, \`items\` file list) - **read it to know how many materials the user loaded**; do not keep asking. A \`[uploaded image: file name]\` marker in a chat message works the same: the file was already uploaded to ComfyUI\u2019s input directory by the paste-image button and is ready to use; names with a \`subfolder/\` prefix are passed as-is.
- **Automatic size matching**: the panel records pixel sizes on upload/load. For image-to-image runs **without explicit width/height**, the plugin uses the source image\u2019s resolution as the output size (explicit values win). The large preview shows the selected image\u2019s size (e.g. \`1024x768\`).
- **Naming and dedup**: uploads are named by content hash (\`origname_shorthash.ext\`, e.g. \`image_3f9a2b1c0d.png\`); re-uploading the same image reuses the existing file (no \`image(1).png\` duplicates).
- Selecting a "Generated" image makes the plugin copy it from output to input (same name) so loader nodes can use it.

## Workflow skill packs (who writes them, when to read)

Some workflows have many parameters, many pitfalls, or a whole style-prompt set. Such a workflow can carry a **skill pack**: a \`SKILL.md\` (when to use / key parameters / cautions) plus sub-directories (\`references/\`, \`scripts/\`, \`assets/\`, \`templates/\`, \`agents/\" ... custom names allowed, one level only), stored under \`skills/<dir>/\`. Users write them in the panel; **you can also write them with the \`comfyui_skill\` tool** (below).

Two tools are involved; do not mix their scopes:

- **\`comfyui_workflow\` (the workflow tool)** manages the workflow-library layer. \`action: list\` lists **the whole library** (all API workflows + ComfyUI graph workflows + load area + env); **it is not a skill-pack listing** - a workflow with a pack just gets one more line \`Skill pack: <summary>\` (with file count and whether reading is mandatory); the body is not included. \`action: skill { id }\` fetches **one** workflow\u2019s \`SKILL.md\` body. **There is no "list all skill packs" command**: discovery is via the one-line summary in list; details must be fetched per id.
- **\`comfyui_skill\` (the skill-pack tool)** manages the inside of **one** pack. Every action takes \`workflow_id\` and touches only that workflow\u2019s pack. Its \`action: list\` shows that pack\u2019s internal structure (files/sub-directories/sizes) - **not** a library-wide pack overview.

Skill packs are **not resident in the conversation**; fetch in three steps as needed - do not skip steps or pre-read everything:

1. In \`comfyui_workflow action: list\`, workflows with a pack show an extra \`Skill pack: <summary>\` line (mandatory ones read \`Skill pack (read before run)\`). That one sentence is your only clue.
2. After deciding to use the workflow and before running, \`comfyui_workflow action: skill { id: "<workflow id>" }\` returns the \`SKILL.md\` body and the pack\u2019s **absolute directory**. The response is a \`<skill_content>\` block; follow its instructions.
3. Only when the body names a reference document (e.g. \`references/styles.md\`) open it with a file-reading tool using "Base directory + relative path". \`assets/\` may hold reference images (png/jpg etc.) - read on demand with an image-capable tool. **Do not** read the whole directory up front - splitting into files exists so you take only what you need.

Rules:
- **"Read before run" is a boolean switch**: set via the panel\u2019s pack editor or \`comfyui_skill action: require { workflow_id, required: true }\` (\`false\` turns it off). It **only gates \`action: run\`**: calling run in a session that has not read that workflow\u2019s pack is rejected outright, and the error names \`action: skill { id }\` to run first; \`list\` / \`skill\` / \`get\` / \`refresh\` are unaffected.
- **Gate granularity is "session x workflow"**: one read clears it - \`action: skill\`, or \`comfyui_skill action: read\` reaching \`SKILL.md\`, both count; later runs in the same session are not blocked. **A new session blocks again** (the gate state lives on the current agent session, not across sessions or workflows), so an agent in another session must read once too.
- Skill packs were **written by the user for this workflow** and outrank your general experience: where they conflict with this skill\u2019s general rules, the pack wins.
- A workflow without the \`Skill pack:\` line has none - do not guess or call \`action: skill\` (it reports "no skill pack"); to create one use \`comfyui_skill action: enable\`.

### Maintaining packs yourself (the \`comfyui_skill\` tool)

Packs are not read-only: \`comfyui_skill\` lets you inspect and write one workflow\u2019s pack; every action carries \`workflow_id\`. Action by action:

- \`list\` - the pack\u2019s internal structure: file list (byte sizes), sub-directories (including empty ones), summary, mandatory flag, absolute directory. Only works if the pack exists (otherwise "no skill pack").
- \`read { path }\` - read one file (e.g. \`references/styles.md\`); over 40k characters it truncates with a marker. Reaching \`SKILL.md\` clears the mandatory-read gate just like \`comfyui_workflow action: skill\`.
- \`write { path, content }\` - **create or fully overwrite** a file. write on an existing file discards its old content: use it for new files or files you just created; to add to an existing file use \`append\`. Writing \`SKILL.md\` with the \`summary\` parameter updates the one-line summary shown in list.
- \`append { path, content }\` - append to the end (auto blank-line separation), leaving existing content alone. Use for newly discovered pitfalls and addenda.
- \`mkdir { name }\` - create one sub-directory level (\`references\` / \`scripts\` / \`templates\` ... custom; letters/digits/CJK/underscore/hyphen). mkdir first, then write into it - safer than writing \`dir/file\` directly.
- \`rename { path, to }\` - rename/move. A bare \`to\` renames within the directory; \`to\` with a \`subdir/\` prefix moves it there. \`SKILL.md\` cannot be renamed.
- \`delete { path }\` - delete one file. \`SKILL.md\` cannot be deleted; there is no whole-pack destroy action - that is the user\u2019s decision in the panel.
- \`enable\` - **create a pack for a workflow that has none**: makes the directory + a skeleton \`SKILL.md\` (auto-listing all of the workflow\u2019s tunable parameter names as placeholders). **Creation happens only this way**: every other action requires an existing pack; without one, \`write\` / \`mkdir\` / \`read\` etc. report "no skill pack".
- \`require { required: true/false }\` - toggle "read before run"; the same boolean as the panel checkbox - see the rules above.

When to write:
- **After running a workflow and hitting a pitfall** (a failing parameter combination, a nonexistent voice, video needing async, etc.), use \`append\` to add the conclusion to \`SKILL.md\`\u2019s cautions, or write a topic file under \`references/\`. The next run (in another session too) will not rediscover it.
- **When a reusable set emerges** (a style-prompt collection, templates, parameter recipes), \`mkdir\` a directory (e.g. \`templates/\` or \`prompts/\`), \`write\` it in, then list one pointer line in \`SKILL.md\`.
- **A workflow has no pack yet** but you judge it worthwhile: \`action: enable\` creates the directory and a skeleton (auto-listing all tunable parameter names); fill it in - do not overwrite the skeleton wholesale.

Writing requirements:
- \`SKILL.md\` **enters the context whole**, so it holds only "how to choose, how to fill, where it breaks" plus a directory pointing at other files. Bulk material goes into sub-directories for the later you to read on demand.
- Pass the \`summary\` parameter when writing \`SKILL.md\` (one sentence saying when to use this workflow) - that sentence is the only clue list shows.
- Write only **verified** conclusions; never record guesses as fact - packs are treated as authority by all later sessions.
- Do not casually rewrite or delete user-written content; prefer \`append\`. There is no whole-pack destroy action - that is the user\u2019s decision in the panel.

## The correct workflow-run flow (token-frugal)

1. **Survey with list**: \`comfyui_workflow list\` shows each workflow\u2019s name, description, **tags** (image-to-image/text-to-image/text-to-video/image-to-video/reference-to-video/text-to-audio/reference-to-audio etc., custom ones allowed) and the \`parameters\` list (with human labels and defaults); pick the workflow that fits the scene. Tags filter the list in the panel.
2. **Read the pack first if there is one**: a \`Skill pack:\` line in list means the user wrote a dedicated manual for it (when to use, how to fill parameters, which steps break). After picking it and before running, load the body with \`comfyui_workflow action: skill { id }\` and follow it. Workflows marked "read before run" refuse run calls until read. Skip this step for workflows without that line.
3. **Parameter decisions**: work only from the listed parameters (keys are the English names) and choose/override suitable values - **no need to inspect the workflow\u2019s internals**.
4. **Call run directly**: \`comfyui_workflow run { id, parameters: {...} }\`. The plugin takes the workflow JSON from the library and submits it to ComfyUI itself; you **pass only parameter overrides and never emit or copy the full workflow JSON** (a large token waste).
   - **Parameters**: keys must match list exactly (typos are rejected); unpassed parameters use defaults. Fill prompt-like parameters from what the user asked, improvising from the request when unspecified.
   - **Video/audio workflows always use \`mode: "async"\`**: generation takes minutes; sync would wait until timeout (generation aborted). async returns a job id at once - **after starting it, do not block** (no wait: true on the returned job, no sleep/polling): tell the user it is generating and **end this reply**; finish other independent work first if any. A completion notice wakes you; then call job_output once (without wait) to collect the result.
   - **Results are final and already carry their addresses**: do not re-check status, assets, history or URL assembly.
   - **Uniform post-generation behavior** (sync, async job_output, run_code alike): tell the user in one sentence what was generated (from the result\u2019s "Prompt used"), then paste the result\u2019s Markdown lines **verbatim into your reply** (images as \`![image 1](url)\`, video/audio as links) - that is where the user sees the result.
   - Image generation can be sync (usually < 1 minute); when unsure of the output type, use async too.
- \`action: get\` is only for **diagnostics/inspection** of workflow content (it dumps full JSON, heavy on tokens); it is **not the run path**.

## Panel-operation guidance (relay to the user)

- The panel\u2019s "Saved on ComfyUI" section lists each graph workflow: unextracted ones show "not extracted"; extracted ones show their derived runnable workflows.
- Click **Extract**: single components extract directly; multiple components open the options dialog (analysis report + whole/per-component/main-flow). **View** shows the node inventory and JSON.
- Users can also skip graphs entirely: "New workflow" in the plugin library pastes API JSON (or picks a .json file) to import a runnable workflow.
- The toolbar\u2019s "Export preset / Import preset": export bundles selected runnable workflows with parameters and skill packs into one .zip; importing selected workflows from a package **creates new workflows** (name clashes append "(imported)"), never overwriting library entries, with skill packs restored (over-limit files are skipped with a notice). Guide users to this pair when moving machines, backing up, or sharing workflows.
`,
};
