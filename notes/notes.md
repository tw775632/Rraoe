# 聊天网站项目笔记

## 当前版本
2.631 背景图下的可读性：只动变量层，散落色值一律收进 `style.css` 顶部。引用框（`.msgQuote` + 输入栏上方的 `#quotePreview` 共用）底色 `--quote-bg` 由 `rgba(0,0,0,0.09)` 改 `rgba(128,128,128,0.8)`（80% 中灰）、新增 `--quote-border: 1px solid rgba(120,120,120,0.5)` 细灰描边并挂到两处、引用文字 `--quote-color` 由 `#4d4d4d` 改 `#2f2f2f`（深灰，中灰底上对比约 4.6:1）；取消按钮 `--quote-x-bg` / `--quote-x-color` 顺带改 `rgba(255,255,255,0.55)` / `#2f2f2f`，否则压在中灰上圆底和叉号都看不清。注释后显示的原文灰字新增变量 `--msg-original-color: rgba(0,0,0,0.8)`，`#messages .msgOriginal` 不再写死 `#999`。气泡内正文、注释气泡、塔罗卡、时间戳底衬未动。
- 2.63 背景图：聊天背景 + 主页面壁纸。两张图进 `media` 仓库、固定 id `chat-background` / `home-wallpaper`（`kind` 分别是 `chatBackground` / `homeWallpaper`），初始化读到内存 `backgroundUrls`；压缩对齐聊天图片（长边 1600 / JPEG 0.82、不裁剪、保原比例），参数是 `BACKGROUND_MAX_EDGE` / `BACKGROUND_QUALITY`；聊天页与主页面各一层绝对定位背景（`z-index:0`，内容层统一 1），不跟滚动、不吃点击；时间戳与日期分隔加半透明白底；聊天详情页与设置通用页各一个入口，已有背景时弹「选择图片 / 恢复默认 / 取消」小窗；轻量恢复没有 media 时背景静默为空。
- 2.62 代码结构重构：把 `index.html` 里剩下的内联业务脚本全部搬进 `js/`（core / data / ui / pages / features / features/chat），index.html 只剩页面结构 + script 清单（509 行）；`style.css` 用未拆分版的 `<style>` 区整段覆盖（2169 行），补齐 2.58–2.61 那 242 行样式、去掉 2.56.1 时代 12 行过期引用框样式。加载方式仍是传统 `<script src>` 顺序加载（不用 ES module，file:// 也不会白屏），全局变量与函数继续共享、不收敛 namespace，每个 `const/let` 只在一处声明。
- 2.6 后台消息通知：页面在后台时 peer 回一批消息弹一条系统通知，一批只在第一条落地时通知一次；显示统一走新增的 `sw.js`（不加 fetch 缓存），设置 → 系统加「消息通知」行显示权限状态并在用户手势里申请权限；通知标题取 peer 备注（备注为空退回 peer 名字），正文固定「发来了消息」；iOS 必须把网页添加到主屏幕并从主屏启动才有权限；页面被系统冻结时不发通知属于系统限制，不做绕过。
- 已发布：2.32（底栏、设置页、重复判断、按行新增）、2.33（单张移动分组 + 未分组刷新修复）、2.331（导入字卡 + 统计弹窗）、2.332（导出文件名带日期）、2.34（分组区改造 + 删除测试字卡）、2.35（查找、结果跳转高亮、字卡编辑、进聊天页滚到底）、2.36（多选批量删除与批量分组）、2.41（设置页三标签 + peer 回复节奏设置）、2.52（多行输入 + 微信式气泡 + 塔罗卡片 + 长按注释）、2.54（图标体系与界面外壳）、2.55（消息时间戳 + 视觉微调 + 查找聊天记录与月历）、2.56（引用功能：user 引用 + peer 随机引用）、2.57（信箱：寄信、每日来信、peer 回信与留言）。
- 已完成：2.37（collections 全面带类型：去重、分组管理/排序/删除、导入导出都按类型；每个类型独立“未分组”；顶部类型切换条）、2.371（导入全部数据成功后的统计弹窗，预留其他类型/日记/图片的展示结构）。
- 版本规则：目标功能全部完成且没有已知 bug，才算发布；多冒出来的功能记为更小一级（如 2.331）。没达标的版本只算“进行中”，不提交发布。

## 文件结构
2.62 起按职责分目录。**加载顺序是硬约束**，index.html 里 27 个 `script` 就是这个顺序，不要调换：

```
/
├─ index.html        页面结构 + script 清单（不再有内联业务脚本）
├─ style.css         全站样式（与未拆分版的 <style> 区逐行对齐）
├─ sw.js             Service Worker：必须留在根目录，注册走 ./sw.js（作用域跟文件位置）
├─ index（未拆分版）.html   合订本基准，不参与运行、不要改
├─ js/
│  ├─ core/
│  │  ├─ state.js         全局状态：pages/barBtn、defaultSettings、appSettings、wordGroups、
│  │  │                   messagesData、mediaData/mediaMap、avatarUrls/AVATAR_KEYS、
│  │  │                   backgroundUrls/BACKGROUND_KEYS、nameDialogWho、
│  │  │                   NAME_SETTING_KEYS、FLAG_SETTING_KEYS
│  │  ├─ utils.js         时间解析与格式化（parseMsgTime/formatMsgClock/formatMsgDay/msgDayKey）、
│  │  │                   随机与延时（randomInt/randomSeconds/sleep）、getDateStamp
│  │  ├─ db.js            IndexedDB 存取层（openDB / hasStore / saveData / loadData）
│  │  ├─ settings.js      normalizeSettings 与校验规则、displayNameOf、saveSettings、setDisplayNames
│  │  └─ boot.js          启动，**必须最后加载**：resize→renderHome、hydrateIcons、renderHome、checkIcons，
│  │                      再接读库 IIFE（openDB → 备份自检 → 读信件 → 读消息 → 读设置 → 读分组 →
│  │                      读媒体/迁移/头像 → renderMessages → 通知参数 → 备份提醒）
│  ├─ data/
│  │  ├─ icons.js         ICONS[name] 图标常量表（只有数据）
│  │  └─ tarot.js         tarotNames / tarotDeck（78 张）
│  ├─ ui/
│  │  ├─ icons-runtime.js hydrateIcons / iconHost / checkIcons + ICON_BUTTON_IDS
│  │  ├─ navigation.js    showPage、返回键 / 「…」/ 底栏绑定
│  │  └─ composer.js      上拉栏：分页、横向手势、圆点、选图入口、禁缩放、syncViewportHeight
│  ├─ pages/
│  │  ├─ home.js          HOME_APPS、renderHome、翻页手势（不再在加载时自己渲染，改由 boot.js 触发）
│  │  ├─ collections.js   字卡页：类型条、分组条、卡片列表、查找、多选批量、导入导出字卡
│  │  ├─ chat-detail.js   详情页：头像/称呼入口与改名弹层、renderChatDetailForm、备注弹窗
│  │  ├─ chat-history.js  查找聊天记录：月历、年月下拉、按日期跳转（pendingJumpDate 在这里）
│  │  ├─ settings-page.js 设置页：步进器、两个速度输入框、三标签、提醒寄信滚轮
│  │  └─ mailbox.js       信箱：信件读写、每日来信/回信/留言结算、列表与读写信弹窗
│  └─ features/
│     ├─ media.js         媒体仓库：rebuildMediaMap/mediaSrcOf/addMedia、头像读取 applyAvatarImage
│     │                   与迁移、cropAvatarToDataURL/handleAvatarFile
│     ├─ background.js    背景图：压缩 prepareBackgroundImage、固定 id 存取、backgroundUrls 读取、
│     │                   renderBackgrounds、两处入口与「选择图片 / 恢复默认 / 取消」小窗
│     ├─ keep-alive.js    后台静音保活（静音 WAV 生成、播放、开关回填）
│     ├─ notification.js  后台通知：类型表、环境闸门、SW 注册、批次通知、点通知回聊天
│     ├─ backup.js        备份白名单与自检、buildBackupPayload、导出全部/轻量化、备份提醒
│     ├─ import.js        normalizeGroupList、导入全部数据、导入字卡、导入统计弹窗
│     └─ chat/
│        ├─ chat-render.js  renderMessages（气泡/塔罗/图片/时间戳/日期分隔/引用框）
│        ├─ chat-notes.js   input/messages/chatArea 三个全局 DOM 引用、长按注释与注释弹窗
│        ├─ chat-reply.js   打字提示、pickReplies、peer 随机引用、回复队列、
│        │                  听 user 说完的等待窗口、peerSendOne、drawTarotCard
│        ├─ chat-compose.js 待发引用预览、输入框自适应、sendMessage、回车发送
│        └─ chat-image.js   发图：压缩参数、编码解码、handleChatImageFile、大图预览层
└─ notes/notes.md     本文件
```

- 加载顺序：`core/state → core/utils → data/icons → ui/icons-runtime → core/db → data/tarot → core/settings → features/media → features/background → ui/navigation → pages/home → pages/collections → pages/chat-detail → pages/chat-history → pages/settings-page → chat/chat-render → chat/chat-notes → chat/chat-reply → chat/chat-compose → chat/chat-image → pages/mailbox → features/backup → features/import → features/keep-alive → features/notification → ui/composer → core/boot`
- 为什么是这个顺序：`pages/home.js` 的 renderHome 需要 state 与 icons-runtime 已就绪；`core/settings` 依赖 state 里的 defaultSettings；`ui/composer` 末尾会调 mailbox 的 `applyLetterWritePadding`；`core/boot` 里要调前面所有模块的函数，所以必须最后。
- 传统脚本共享同一个全局词法环境：**同名 `const/let` 只能出现一次**，否则后加载的文件整体 SyntaxError。改名/搬家后搜一遍 `^\s*(const|let)\s+名字` 确认只有一处。
- 函数声明不受顺序限制（调用都发生在页面加载完之后），但顶层**立即执行**的语句（home.js 的 renderHome、chat-reply.js 的 renderTypingState、composer.js 的 initComposerSheet、各文件顶部的 addEventListener）仍按 script 顺序执行。

## 数据存储
- IndexedDB 数据库名：`chatAppDB`
- 仓库：`messages`（聊天记录）、`collections`（字卡总库）、`settings`（peer 回复节奏）、`media`（图片 / 表情包 / 头像，2.58 新增）、`images`（老头像仓库，键 `avatar_user` / `avatar_peer`；2.574 起不再写入，旧数据原地保留）、`letters`（信件，2.57 新增）、`audios`（静音保活音频，2.59 新增）
- media 结构：数组存在键 `all` 下，每条 `{ id, kind, mime, data, createdAt }`；`kind` 为 `image` / `sticker` / `avatar` / `chatBackground` / `homeWallpaper`（后两个是 2.63 的背景图，id 固定为 `chat-background` / `home-wallpaper`，同一个位置只留一条）
- audios 结构：固定 id `silent-keepalive`，值直接是 Blob（`audio/wav`，8000Hz / 8-bit / 单声道 / 600 秒，约 4.8MB），不存 base64；可再生，不进备份
- IndexedDB 版本：7（2.59 加 audios 仓库；2.58 加 media 仓库；2.574 修复升到 6，让卡在 5 但缺 media 的老库补建；每次升版本只补建缺失仓库，老库升级不动原有数据）
- 键都是 `all`
- 消息结构：`{ who, text, time }`，塔罗消息额外有 `type: "tarotCard"`、`cardName`、`position`、`note`；图片消息有 `type: "image"`、`mediaId`、`width`、`height`（2.581，图片本体在 media 仓库，消息里不写 dataURL）；注释可带 `noteHidden: true` 表示临时隐藏；引用消息额外有 `quote: { text, name }` 快照
- 信件结构：`{ id, direction: "sent"|"received", body, toName, fromName, date, status, createdAt }`，寄出侧另有 `replyAt / repliedAt / reply / replyCards / replyTarots`，收到侧另有 `bodyCards / bodyTarots / userReply / replySentAt / followUpAt / followUp / followUpCards / followUpTarots`；`date` 是本地日期 `YYYY-MM-DD`，每日来信的 `id` 用 `"R" + 日期` 天然去重

## 已完成功能
- 聊天：发消息、peer 随机回复（字卡与塔罗同池随机）、塔罗正逆位、peer 主动发消息
- 注释：长按 peer 消息 1 秒进入选中态（压暗 + 弹出小操作框），按注释状态给出添加/更改/隐藏/显示；双击写注释已全部取消
- 注释展示：字卡有注释时气泡内只显示注释、原文降级为气泡外下方灰字；塔罗注释用淡紫气泡显示在卡片下方，卡片右上角有紫心标记
- 注释隐藏：`noteHidden` 随消息持久化，刷新后仍隐藏；「显示注释」恢复
- 注释输入：自绘圆角弹窗（请输入注释 + 文本 + 确认/取消），空内容确认等于删除注释；user 消息没有注释入口，历史 user 注释已清理
- 输入区：多行自适应输入框，最多 4 行后框内滚动，回车发送；浅灰白底栏包裹「+」、输入框、表情包、Recording，按钮尺寸不随输入框变高；Send 按钮已删除
- 消息外观：微信式左右气泡，user 右侧绿色、peer 左侧浅灰白，两侧灰方块头像占位，去掉署名区
- 塔罗卡片：淡紫底、紫色描边、9:16；高度按消息正文四行行高计算，牌名居中，逆位内容倒置
- 修复：长按退出选中态误收起塔罗注释气泡；刷新后塔罗注释气泡默认收起（现按数据默认显示）
- 聊天页：输入框固定在底部，只有消息区滚动
- 字卡：按分组展示、切换分组
- 新增字卡：弹窗多行输入，一行一张；可选分组（默认“未分组”）；全局防重复
- 删除字卡：卡片右侧删除并二次确认
- 移动字卡：卡片上“分组”按钮，可移到已有分组或现场新建分组
- 字卡编辑：卡片上“编辑”按钮，改内容；预填原值，空值与未改动不保存，同类型内查重，原位替换不改分组
- 查找：字卡编辑页关键词查找，去空白、忽略大小写、包含匹配，结果同时显示字卡与所属分组
- 查找结果跳转：点结果跳到该分组并高亮定位（必要时滚动到可见区），点空白处解除高亮
- 多选批量：顶栏「多选 / 退出多选」开关；进入后可点整张卡片切换选中，选中的卡片蓝框并带勾选标记
- 全选 / 取消全选：只作用于当前分组；工具条实时显示已选数量
- 批量删除：二次确认弹窗写明本次删除的条数
- 批量分组：复用单张的分组弹窗；拦“新分组名重复”与“目标＝当前分组”，目标组已有同名卡时跳过不报错
- 退出多选：整区重画，勾选标记与蓝色选中态一并清掉
- 聊天页：进入时自动滚到最新一条消息
- “未分组”里的字卡在刷新、导入后都能保留
- 默认数据：首次打开只有空的“未分组”，不预置测试字卡
- 分组条：一行横向滑动，未选中的按钮只显示前 4 个字，选中的显示全名
- 分组管理：展开键打开面板，面板内可重命名、上下移排序、删除；新增分组后自动选中
- 删除分组三选一：删组并删除组内字卡 / 只删组、字卡并入未分组 / 取消
- 导入：合并导入，与现有字卡比对，重复的跳过
- 导入兼容外部回复软件格式（customReplyGroups / items），多余属性忽略且不报错
- 导出：设置页“导出全部数据”（先确认再下载）、字卡页“导出字卡”
- 底栏：主页面、字卡编辑、设置显示；聊天页隐藏
- 多类型：每个分组带 type；去重按类型；每个类型各自一个“未分组”；分组管理/上移下移/改名/删除只作用于当前类型；导入导出保留 type
- 类型切换条：顶部显示 字卡 / 词典拼句 / 拍一拍 / 表情包，未做的置灰；每个类型记住各自当前分组；“新增字卡”按钮名字跟着类型变
- 导入全部数据：完成后弹统计窗——分组/字卡的新增与跳过、聊天天数与条数、设置已应用
- 设置页三标签：通用 / 聊天 / 系统，默认停在通用；通用放导出、导入全部数据，系统先留占位说明
- peer 回复节奏设置：回复速度（最短 / 最长，可手动输入）、回复条数（最少 / 最多）、听 user 说完（等待秒数）；条数与等待用「− 值 ＋」调整，改完立即保存
- 回复速度两项可手动输入：只接受数字和小数点，其它字符静默丢弃；允许空、单个小数点等中间态，失焦或回车时按范围校正并回填
- 设置范围由 normalizeSettings 统一校正（条数 1–10、最少≤最多、最快≤最慢），刷新、切标签、导入备份后都能回填
- 修复设置页内容变长后底栏被顶出屏幕（重复容器 + 多余闭合标签导致底栏跑到 #app 外面）
- 存储：`settings` 仓库（键 `all`），IndexedDB 版本 3
- peer 正在输入提示：顶栏单行（返回 + 标题 peer），输入框上方提示条默认隐藏；一批回复排队时显示、最后一条落地后消失，连发按批次计数不闪断；提示不写入消息、不参与注释与导出
- 数据存本地 IndexedDB，刷新不丢
- 2.54 主页面：手机桌面式排布——顶部透明小组件占位约占屏高三分之一，图标区从下半屏开始，每行四个；图标 70×70、圆角约 17、深灰边框；超出一页横向翻页，底栏上方圆点指示当前页
- 2.54 聊天详情页：顶部左右两个头像（圆角方形 8px）与称呼；点头像选本地图片，居中裁剪压缩到 256×256 存入 `images` 仓库，聊天消息与塔罗行显示真实头像，没头像仍是灰方块；点称呼改为弹层改名
- 2.54 图标库：新建 `icons.js`（`ICONS[name]` + HTML `data-icon` 占位 + `hydrateIcons` 统一填充）；底栏、聊天顶栏、输入行、字卡工具条、设置页、分组管理、注释菜单、字卡卡片的按钮逐步改成纯图标
- 2.54 底栏选中态：当前页签黑色，其余深灰
- 2.54 按钮外观：输入行「+」与聊天顶栏「…」圆形白底，其余图标按钮透明、无边框、无阴影；禁用态与红色删除等危险色保留
- 2.54 导入导出入口：「导出全部数据」「导入全部数据」改成图标 + 文字；删掉「选择文件」按钮，点导入按钮直接拉起文件选择，`#importFile` 隐藏
- 2.54 修复：peer 头像被 CSS `background` 简写覆盖 `background-size` 导致显示空白，改成 `background-color` 后 user / peer 都按 `cover` 正常显示
- 2.551 消息时间戳：每条消息在头像上方显示 `时:分`（24 小时制、补零）；同一发送者同分钟内连续消息只标第一条，换发送者重新标；跨天时在新一天第一条前插入居中灰色日期（本年「X月X日」，非本年「XXXX年X月X日」）；user / peer 与塔罗消息同样显示；历史消息没有 `time` 时不显示、不伪造
- 2.551 视觉微调：气泡最大宽度按对侧头像与间距计算（2.553 修正为两侧都扣减）、消息区两侧各留 10px 页边距；主页软件图标 65×65、圆角 16；表情包 / Recording 图标 22px（热区仍 40）；顶栏 / 底栏统一浅灰 `--bar-bg`，输入框圆角 10px、边框 #ddd
- 2.551 图标自检：`checkIcons()` 在初始化及各重绘点跑一次，控制台列出「未知图标键 / 缺少图标占位」，全部正常时输出「图标自检通过」
- 2.551 修复：图标占位与 `.btnIcon` 样式整段丢失导致按钮无图标——按 2.54 规格补齐占位、样式与 `hydrateIcons` 动态填充；`renderTypeBar` / `renderSelectTools` 改文案时改用 `aria-label`，不再用 `textContent` 覆盖图标
- 2.551 修复：「选择文件」按钮回退再现——再次删除并隐藏 `#importFile`，改由「导入全部数据」触发；`accept=".json"`，处理完清空 value，同一文件可重复导入
- 2.552 查找聊天记录入口：聊天详情页新增整行「查找聊天记录」，右侧 `chevron-right`，点击进入独立页面（进入时隐藏底栏）
- 2.552 查找聊天记录页面：浅灰顶栏 + 居中标题 + 左侧返回；顶栏下年月按钮（当前月 + `chevron-down`，本版不展开）；周表「日 一 二 三 四 五 六」固定不滚；月历列表独立滚动
- 2.552 月历渲染：月份从最早聊天记录所在月连续排到当前月；每月无边框卡片，左上「X月」与日期之间一条横线；日期网格与周表列严格对齐；有记录月份标题黑、整月无记录灰，同月无记录日期数字变灰；打开时自动滚到当前月今天；无消息时显示「暂无聊天记录」；每个日期格带 `data-date="YYYY-MM-DD"`
- 2.553 年月下拉：点年月按钮弹出月份浮层（最早记录月 → 当前月），当前月高亮；选后关闭、列表滚到该月、按钮文本同步；Esc 与点空白关闭，键盘可操作
- 2.553 按日期跳转：点有记录的日期回到聊天页并定位到该日第一条消息（顶部留 12px），不加高亮、不加闪烁；无记录日期点击无效；定位复用 2.552 的 `data-date`
- 2.553 今天样式：改为深绿圆底白字（`--cal-today-bg`）、无边框；其它日期样式不变
- 2.553 顶栏标题居中：顶栏改三栏 grid，标题相对整个顶栏居中，返回按钮不挤压（320 / 375 偏移均为 0）
- 2.553 修复：日历跳转后仍停在最新消息——「进入聊天页贴底」与「定位到目标」两次滚动互抢同一位置，改为标记位串行：跳转进入时先不贴底，渲染完成后统一定位，之后恢复正常贴底
- 2.553 修复：气泡最大宽度只扣了自己这一侧，长消息会一路伸到屏幕另一头；改为两侧都扣 `calc(100% - (avatar + gap) * 2)`，375 下最大 267、320 下 212，短文本仍按内容收缩
- 2.56.1 引用入口：编辑栏更名并新增「引用」按钮（`quote` 图标）；点后把当前消息存成快照 `msg.quote = { text, name }`（不存源消息 id）；输入栏上方出现引用预览，与输入框等宽、单行截断，右侧 X 取消待发引用，发送后不再显示 X
- 2.56.1 已发送引用：引用框显示在气泡上方，宽度为气泡最大宽度减 8、最多两行截断；圆角、间距与预览保持一致
- 2.56.1 长按菜单：user 自己的消息也支持长按，菜单只有「引用」；peer 菜单保留注释项，后面加引用
- 2.56.1 引用样式：字号取正文 0.75 倍（约 11.25px）、行高按比例、间距 3px、圆角 4px，文字与底色都比正文深一档，全部走 `:root` 变量
- 2.56.2 peer 随机引用：`PEER_QUOTE_RATE = 0.25` 决定是否引用，从最近 20 条消息（用户后来自行把窗口从 15 条改成 20 条）里挑候选，双方消息都算、peer 可以引用自己；昵称按被引用消息的发送者取；塔罗取「牌名 · 正/逆位」文字快照
- 2.56.2 实现：抽引用逻辑独立成 helper（`msgQuoteText` / `buildPeerQuote`），文字回复与塔罗回复两条生成路径共用，不挂在 user 的发送分支上
- 2.57.1 信箱入口：主页面新增 App「信箱」（`mail` 图标），点进独立页面，底栏隐藏，左上返回主页面
- 2.57.1 页面结构：顶栏两个页签「寄出的信」「收到的信」，每次进入默认寄出侧；顶栏下一行状态文案（寄出侧当天已寄出才显示，未寄出不占位）；下方按月分组列表，标题如「2026年12月」，当月默认展开、其余折叠，组内由新到旧
- 2.57.1 信封卡片：微圆角方框，封盖用 `clip-path: polygon(0 0, 100% 0, 50% 100%)` 做在高 1/3、宽 1/2 处的三角；寄出淡蓝、收到淡绿（走变量）；右上角心形压在封盖上且不吃点击；左下角日期小字
- 2.57.1 弹窗：点卡片弹读信窗（抬头、正文、落款、日期）；当天未寄出时进信箱自动拉起信纸写信窗——纸张色 + 细边框 + 行距感，抬头「致 peer：」，右下落款 user 换行「XXXX年XX月XX日」，中间输入框无边框无底色、可滚动且不改变落款位置，右下羽毛（`feather`）寄出
- 2.57.1 存储：`db.js` 升到 v4，只补建缺失的 `letters` 仓库（老库升级不动原有数据），读写仍走 `loadData` / `saveData`，键 `all`
- 2.57.2 回信时间：寄出时即写入 `replyAt`（寄出后 18–24 小时随机），进信箱页面时结算；到点生成回信，`status` 变 `replied`、心形转红、状态行改为「peer 已经回信了，去读读看」
- 2.57.2 拼装 helper：`buildLetterBody(options)` 负责挑卡与拼文本，张数区间可传参；配置常量包括 `LETTER_CARD_COUNT`（8–12 张全库字卡、不重复）、`LETTER_TAROT_COUNT`（0–3 张塔罗快照「牌名 · 正/逆位」）、`LETTER_SEPARATORS`（「。」「，」「？」「！」「……」或空格，逐个随机抽取）、`LETTER_ENDINGS`（收尾符）、`LETTER_EMPTY_REPLY`（字卡库为空时的兜底句）
- 2.57.2 结构化数据：字卡存 `replyCards: [{ front, back }]`（背面先留空，便于以后扩展）、塔罗存 `replyTarots: [{ name, position, text }]`，正文只是展示层文本
- 2.57.2 幂等：结算后状态即为 `replied`，同一条信不会重复生成，刷新不重复；多条待回信一次进页面一起结算；塔罗库为空则不带塔罗，字卡库为空给兜底句而不是空信
- 2.57.3 每日来信：`ensureDailyLetters()` 进信箱时按天补信——取已有记录（寄出 + 收到）里最早的一天到今天，缺哪天补哪天；一封都没有时只补今天，并以今天为起点；`id = "R" + 日期` 天然去重；一次最多补 90 天（`LETTER_BACKFILL_MAX_DAYS`），防异常数据拖死
- 2.57.3 来信内容：正文同样是 8–12 张全库字卡 + 0–3 张塔罗快照，复用 `buildLetterBody()`；结构化数据存 `bodyCards` / `bodyTarots`，状态 `received` 收到未回（心形绿）
- 2.57.3 回信：读信弹窗里的「回信」入口只在收到的信且尚未回信时出现；信纸弹窗加模式（`send` / `reply`），回信弹窗上半部分是「peer 的来信」（字号略小、可内部滚动），下半部分才是「致 peer：」+ 隐形输入框 + 落款 + 羽毛寄出；回信后写 `userReply`、`replySentAt`、`status = "replied"`（心形转红，留言未到也红），并写入 `followUpAt`（回信后 8–12 小时随机）
- 2.57.3 留言：`settleFollowUps()` 到点生成 6–10 张字卡 + 0–3 张塔罗的短留言，写入 `followUp / followUpCards / followUpTarots`，读信弹窗以「peer 的留言」块展示；同样进页面结算、幂等、支持多条一次结算
- 2.57.3 状态行四态：收到侧只看今天这封信，按顺序互斥判定——今天还没来信「peer 的信件还在路上」；来信已到未回「peer 的信已经寄到，等待你回信」；已回信、留言未到「peer 已收到你的回信，正在给你留言」；留言已到「peer 已留言，期待明天给你的信件」
- 2.57.3 结算顺序：`renderMailbox()` 固定为「补每日来信 → 结算回信 → 结算留言 → 渲染页签/状态行/列表」，全部由数据推导，刷新后一致
- 2.57 修复：日历「今天」的绿色圆显示成椭圆——`.calDay` 只写了 `height: 38px`，宽度被七列网格拉到约 44px；补 `width: 38px`、`box-sizing: border-box`、`justify-self: center` 后 375 与 320 下实测均为 38×38 正圆
- 2.57 调整：读信弹窗去掉字卡 / 塔罗的结构化列表与统计行，只留正文（来信正文、我的回信、peer 的留言都是纯正文）
- 2.57 调整：信件正文统一首行缩进 2em（`--letter-indent` + `.letterText`，按 `\n` 拆段逐段缩进），寄出正文、来信、回信、留言一律生效
- 2.57 调整：拼信时每 2–4 张字卡随机换一次行（`LETTER_BREAK_EVERY = { min: 2, max: 4 }`），塔罗照旧混排不计数，换行用真实 `\n`，渲染保留换行
- 2.57 调整：信箱返回键去掉边框（透明无边框、热区不变）；羽毛按钮改为无边框圆形、卡其底 `--letter-btn-bg: #ece3cd`、深棕图标 `--letter-btn-icon: #5b4636`
- 2.57 调整：信封封盖加描边——`clip-path` 上的普通 border 无效，改用叠层三角（`.letterFlapEdge` + `scale(1.012, 1.05)`）露出约 1.2px 的边；描边色 `--letter-flap-sent-edge: #bcd6f0` / `--letter-flap-received-edge: #bae0c9`，比填充略深一点
- 2.57 清理：删掉信箱页三个临时测试按钮（来信 / 回信 / 留言）及其 CSS、JS 绑定，净删 63 行，`testLetter*` / `mailboxTestRow` / `mailTestBtn` 零残留，正常结算路径不受影响
- 2.574 头像并入 media：头像从 `images` 仓库搬进 `media`，`kind = "avatar"`，id 固定为 `avatar_user` / `avatar_peer`（同一字符串既是老键名也是固定 media id），读取统一走 `mediaMap[avatarId]`，没图再退回 `images` 老键
- 2.574 幂等迁移：`migrateAvatars()` 在初始化时跑一次——media 里已有同 id 就跳过；搬之前先 `exportAllData()`（非 lite 完整备份），搬完 `images` 老数据不删；导入备份后也跑一次迁移（`skipBackup: true`，避免连续下载）
- 2.574 存储流程不变：选图 / 居中裁剪 / 压缩到 256×256 JPEG 都照旧，只是最后写 `media`（固定 id 覆盖），不再写 `images`
- 2.574 备份口径：完整备份含头像（头像在 media 里一并带走）；轻量化导出仍排除整个 media，头像不进轻量文件；用轻量文件恢复到没有头像的环境时，头像位置显示灰底占位，不报错不空白
- 2.574 导入：完整备份里的头像按固定 id 覆盖本机同位置头像；图片 / 表情包仍按 id 去重跳过
- 2.574 修复：打开就自动下载备份 + 备份提醒不弹 —— 根因是老库卡在版本 5 却没有 media 仓库（升级那一次浏览器用的是缓存的旧 db.js），`saveData` 遇到不存在的仓库静默跳过，媒体写入永远不落库，于是两处迁移每次启动都重跑、每次都导一份备份并标记「今天已备份」。修法：db.js 升到版本 6 补建 media + `hasStore()` 判断；头像迁移全程不导备份、不写备份状态；内嵌媒体迁移改用 `downloadMigrationBackup()`（只下载文件，不写 `lastBackupAt` / `backupReminderDismissedDate`），备份提醒只由用户主动导出后才置为当天已备份
- 2.575 信件进备份：`loadLettersOnce()` 在启动时读一次（不用进信箱页），`exportAllData()` / `exportAllDataLite()` 改成 async 且导出前先 `await loadLettersOnce()`；once 标记保证已读过就直接返回、不重复读
- 2.575 导出清单写全：`exportContentList` 改为「字卡与分组 / 聊天记录（含注释 / 塔罗 / 引用）/ 设置与称呼备注 / 信箱信件 / 图片、表情包与头像」；设置页轻量按钮下与导出弹窗底部各加一句「轻量化导出不含图片、表情包与头像」
- 2.575 启动自检：`BACKUP_STORES` 白名单常量（仓库名 → 备份键，`lite:false` 表示轻量化整仓排除，目前只有 media）+ `checkBackupCoverage()`，在 `openDB()` 之后跑；库里有、白名单没有的仓库用 `console.warn("[备份自检] 仓库「X」不会进备份…")` 点名（当前会报 `diaries`、`images`），都覆盖时输出「[备份自检] 通过」
- 2.581 上拉栏功能键：`COMPOSER_SHEET_ITEMS` 改成 `{ label, icon, action }`，`initComposerSheet()` 为每项生成「`.composerItemSquare` 方块（白底 / 无描边 / 圆角 12 / `aspect-ratio: 1`）+ `.btnIcon` 图标 + `.composerItemName` 名字」；格子沿用 `#composerSheet` 的四列网格（一行四个、两行共八个），本版只亮第一格「图片」，其余留空不放占位方块；图标走 `data-icon` + `hydrateIcons`
- 2.581 选图：点「图片」→ `openChatImagePicker()` 先收起上拉栏再点 `#chatImageFileInput`（`accept="image/*"`、不设 multiple、用完清 value）；非图片文件直接忽略
- 2.581 压缩：`prepareChatImage()` —— 原文件小于 200KB 直接用原图，否则 canvas 重画，长边上限 1600px、JPEG 0.82、保持原比例（只缩不放）；参数在 `CHAT_IMAGE_MAX_EDGE` / `CHAT_IMAGE_QUALITY` / `CHAT_IMAGE_KEEP_BYTES`
- 2.581 图片消息结构：`{ who:"user", type:"image", mediaId, width, height, time }`，消息里只记 `mediaId` 与宽高，dataURL 存 `media` 仓库（`addMedia(dataUrl, "image")`）
- 2.581 图片显示：沿用塔罗那套「非文字消息」分支（同一个 `renderMessages`、同一套时间戳 / 日期分隔 / `data-date` 定位），不裹气泡；宽度取 `msg.width`、`height:auto` 保比例，超过 `--msg-max-width` 由 `max-width:100%` 收住，圆角 8px，user 靠右贴自己头像；媒体不在本机时沿用「不在本机」占位提示
- 2.581 长按与引用：不另写手势，复用 `bindNoteLongPress` / `enterNoteSelection` / `.msgSelected`；`showNoteMenu` 对 `image` / `sticker` 只给「引用」（不做注释）；`msgQuoteText` 对图片返回「[图片]」，引用格式仍是「昵称：[图片]」
- 2.581 算正常消息：写入 `messages`、带 `time`，日历能按日期定位；发送后自动贴底，并走 `beginUserReplyWindow()`，peer 照现有节奏回复
- 2.582 预览层结构：独立覆盖节点 `#imageViewer`（内含 `#imageViewerImg` + `#imageViewerHint`），`position: fixed`、`z-index: 1600`（压过底栏 999 / 上拉栏 21 / 注释菜单 1200）；黑底 + 图片 `object-fit: contain` 居中完整显示，不缩放、不双击放大、不左右切换
- 2.582 安全区：`padding` 四边都用 `calc(env(safe-area-inset-*) + 12~16px)`，顶边让开刘海与状态栏，图片不贴上沿
- 2.582 关闭：点图片本身与点空白同一次 click（都作用在 `#imageViewer` 上），桌面端另加 `Escape`；打开后 300ms 内的 click 不生效，防止开完被同一次点击立刻关掉；加载失败时 `#imageViewer` 加 `.failed` 收起图片、只留「图片加载失败」一句，不黑屏卡住
- 2.582 轻点与长按区分：`bindNoteLongPress(el, msg, onTap)` 加了第三个可选参数——长按定时器一触发就置 `longPressed = true`，`pointerup` 时只有 `!moved && !longPressed` 才调 `onTap`；图片的 `onTap` 是 `openChatImagePreview(src)`，占位图（取不到 src）不给回调，点了没反应；长按菜单开着时轻点先退出选中、不叠预览
- 2.582 防穿透与滚动位置：打开前记 `imageViewerScrollTop = chatArea.scrollTop`，打开期间用 `touchmove` / `wheel`（`passive:false`）拦掉背景滚动，关闭时把 `chatArea.scrollTop` 原样写回；关闭只移除 `.show`（`display:none`），节点不挡后续点击
- 2.5821 图片宽度：新增 `--msg-image-max-width: calc(75% - (var(--msg-avatar-size) + var(--msg-gap)) * 1.5)`（等价于气泡最大宽度 × 0.75，百分比与 px 部分一起缩）；`renderMessages` 里图片消息的 `.msgStack` 上限改用它，文字气泡仍用 `--msg-max-width`；图片仍带 `img.style.width = msg.width px`，原图比上限窄就按原图宽、不放大；全屏预览层不受影响
- 2.583 上拉栏分页：`COMPOSER_SHEET_ITEMS` 按 `COMPOSER_PAGE_SIZE = 4 × 2 = 8` 自动 `slice` 切页，页数 = `Math.ceil(条目数 / 8)`，不写死；面板改成 flex 竖排（`#composerPager` + `#composerDots`），每页 `.composerPage` 四列网格、`flex: 0 0 100%`，轨道 `#composerTrack` 靠 `translateX(-页号 * 100%)` 切页
- 2.583 高度：`layoutComposerPages()` 量出一行格子的实际高度 × 2 + 行间距，写成 `#composerPager` 的固定 px 高度（窗口 resize 时重量一次），所以第二页只有 1 个键时高度也不跳；不足两行不补占位块，空位就是底板
- 2.583 手势：`pointerdown` 起手、`pointermove` / `pointerup` 挂到 document（手指移出面板也跟手），横向位移实时写进 `translateX(calc(-页号*100% + dxpx))`；首尾继续拖用 0.3 阻尼；松手按「位移 > 页宽 1/4」或「位移 > 24px 且 300ms 内」翻页，否则回弹；竖直方向起步的手势不接管、直接回弹
- 2.583 点击防误触：移动超过 10px 即置 `composerDragMoved`，功能键的 click 看到这个标记就跳过并复位；没拖动时 `pointerup` 直接返回，click 照常选图
- 2.583 圆点：一页一个，6px 圆点 + 6px 间距（`::after` 把热区扩到约 18px），当前页 `#999`、其余 `#ddd`；`goComposerPage` 里同步 `.active`；页数 ≤ 1 时给 `#composerDots` 加 `.hidden` 整排隐藏
- 2.59 静音音频：`buildSilentWav(600, 8000)` 现场拼 8-bit 单声道 PCM WAV（44 字节头 + 采样区 `bytes.fill(0x80, 44)`，静音值是 0x80 不是 0），`ensureKeepAliveSilence()` 先读 `audios` 的固定 id `silent-keepalive`，`saved instanceof Blob && size > 0` 就直接用，没有才生成一次并 `new Blob([...], {type:"audio/wav"})` 落库；内存里 `keepAliveBlob` 缓存，关掉再开不必重读库
- 2.59 播放：`playKeepAlive()` 取 Blob → `URL.createObjectURL` → 填到 HTML 里的 `<audio id="keepAliveAudio" loop playsinline preload="auto">` → `play()`；objectURL 只在第一次创建、整个开关期间复用；`stopKeepAlive()` 走 `pause()` + 去掉 `src` + `load()` + `revokeObjectURL`，并清空 `keepAliveUrl`，不泄漏；不设 `muted`（静音是音频内容本身，muted 有些系统不算「正在播放」），也不设 `navigator.mediaSession`（避免锁屏媒体控件）
- 2.59 自动播放：启动读设置后 `applyKeepAliveState()` 按需播；`play()` 被拒（NotAllowedError 等）就 `bindKeepAliveGesture()` 挂一次性 `pointerdown` / `keydown`（capture），触发后自己摘掉再重播；`visibilitychange` 回到 `visible` 且 `audio.paused` 时自动重播，兜住 iOS 切后台挂起
- 2.59 设置项：系统页第一行「后台静音保活」用 `.settingRow.settingSwitchRow` + 纯 CSS `.switch`（52×32 滑槽、26px 白色滑块、`aria-checked="true"` 时底色 `#34c759` 且滑块 `translateX(20px)`），右侧 `#keepAliveState` 显示「开启 / 关闭」；行容器可继续往下加；开关状态存 `settings.keepAliveEnabled`（布尔），`defaultSettings` 默认 false，`normalizeSettings` 用 `FLAG_SETTING_KEYS` 跳过数字那套并按 `=== true` 判定，老备份缺键回落 false；`renderKeepAliveSwitch()` 挂在 `renderSettingsForm()` 里，刷新与导入后都同步
- 2.59 备份口径：`REGENERABLE_STORES = ["audios"]`，启动自检里一并算作已覆盖，控制台不再因 `audios` 报警；`buildBackupPayload` 与导入流程完全不碰它，任何时候打开都能按需重新生成且幂等
- 2.6 sw.js 结构：和 index.html 同级（注册用相对路径 `./sw.js`），只有四段——`install` 里 `skipWaiting()`、`activate` 里 `clients.claim()`（页面注册完立刻能收消息）、`message` 里接 `show-notification` 调 `self.registration.showNotification()`、`notificationclick` 里聚焦已有页面并 `postMessage` 通知页面切聊天，没有页面才 `clients.openWindow("./?fromNotification=1")`；**刻意不写 fetch / cache**，避免页面更新被旧缓存卡住
- 2.6 类型表：`NOTIFICATION_TYPES` 本版只有 `peerMessage`（title 模板 `{chatTitle}`、body「发来了消息」），由 `renderNotificationTemplate()` 按 `{键}` 填充；`NOTIFICATION_STATUS_TEXT` 对应「已开启 / 未开启 / 未授权 / 当前环境不支持 / 请先添加到主屏幕」；以后加类型只往表里加一项
- 2.6 环境闸门：`notificationEnvState()` 依次判 `"Notification" in window`、`"serviceWorker" in navigator`、`window.isSecureContext`、iOS 是否以主屏幕模式打开（`navigator.standalone` 或 `(display-mode: standalone)`），返回 `unsupported` / `notHomeScreen` / 空；`notificationStatus()` 再叠权限得出 `granted` / `default` / `denied`
- 2.6 注册：`registerNotificationSW()` 在启动读完设置后调一次（环境不支持直接记 `failed`，失败也只记状态、不弹窗），成功后 `await navigator.serviceWorker.ready` 再把 `registration` 缓存在内存，状态走 `idle / registering / ready / failed`
- 2.6 发送：`postNotification(typeKey, tag)` 只在「`document.visibilityState === "hidden"` + 权限已授予 + SW 就绪」时 `postMessage`；标题取 `appSettings.peerRemark`、空则 `displayNameOf("peer")`，正文「发来了消息」，`tag` 用批次 id；iOS 不碰 `new Notification()`，`postMessage` 外面包一层 try/catch 兜住 SW 换代
- 2.6 触发点：`scheduleReplyBatch()` 建 `batch = { id: nextPeerBatchId(), notified:false }`（`peer-batch-时间戳-自增序号`），传给 `runReplyBatch(items, batch)`；循环里只有 `i === 0` 调 `notifyPeerBatchOnce(batch)`，函数先把 `notified` 置真再发，同一批后续与重入都不再发，不同批 tag 不同、通知不互相顶掉
- 2.6 点击回聊天：SW 发 `notification-click`，页面 `handleNotificationClick()` 判断 `#chatPage` 未激活就清掉 `pendingJumpDate` 再 `showPage("chatPage")`（内部会贴底），已在聊天页只滚到底；SW 找不到页面新开窗口时带 `?fromNotification=1`，`handleNotificationLaunchParam()` 在首次渲染后切聊天页并用 `replaceState` 清参数
- 2.6 设置行：系统页「后台静音保活」下面加 `.settingLinkRow`「消息通知」+ `#notificationState`，`renderNotificationRow()` 挂在 `renderSettingsForm()` 里；点整行在用户手势里 `Notification.requestPermission()`，授权成功立刻注册 SW 并刷新状态；已拒绝只提示去系统设置，环境不支持 / 非主屏幕模式各给对应提示，不反复弹系统框
- 2.6 系统限制：页面被系统冻结（后台久置 / 锁屏挂起）后页面 JS 停止运行，这一批回复根本没跑到发通知那一步，所以不会弹——只有页面还活着（后台但未被冻结）才通知；这是系统行为，不做保活式绕过，真机验证时以后台刚切换走、几分钟内的回复为准

- 2.63 背景图存储：`media` 里固定 id `chat-background`（kind `chatBackground`）与 `home-wallpaper`（kind `homeWallpaper`），写法与头像一致——先 filter 掉同 id 再 push，`saveData("media","all",mediaData)` 一次覆盖；初始化 `loadBackgroundUrls()` 按 `mediaMap` 取，取不到就是空串；`backgroundUrls = {chat, home}` 是内存缓存（定义在 state.js，和 `avatarUrls` 同一类）。
- 2.63 压缩：`prepareBackgroundImage(file)` 复用 chat-image 的 `readImageFileAsDataUrl` / `decodeImageDataUrl`，长边上限 `BACKGROUND_MAX_EDGE = 1600`、`BACKGROUND_QUALITY = 0.82`，只缩不放、保持原比例、不裁剪；透明图先垫白底再转 JPEG。
- 2.63 聊天背景层级：`#chatBackgroundLayer` 在 `#chatPage` 内、`#chatHeader` 之前，`position:absolute` 四边 0、`background-size:cover`、`background-position:center`、`pointer-events:none`、`z-index:0`；`#chatHeader` / `#typingBar` / `#chatArea` / `#inputArea` 统一 `position:relative; z-index:1`，顶栏与输入底栏的不透明底色不会被盖住，消息滚动时背景层不动。
- 2.63 主页面壁纸：`#homeWallpaperLayer` 在 `#homePage` 内、`#homeWidget` 之前，同样绝对定位；`#homePager` / `#homeDots` 抬到 `z-index:1`，翻页轨道和圆点在壁纸之上、壁纸整页共用一张；底栏在 `#pageContainer` 外面，天然在壁纸之上。
- 2.63 时间戳底衬：`.msgTime` / `.msgDay` 加 `--msg-chip-bg: rgba(255,255,255,0.85)` 白底、`--msg-chip-border: rgba(0,0,0,0.08)` 0.5px 描边、`--msg-chip-radius: 6px` 圆角、`padding: 1px 6px`；没有背景图时几乎看不出变化。
- 2.63 入口：聊天详情页「查找聊天记录」下方新增 `.chatDetailEntry`「设置当前聊天背景」；设置 → 通用最上方 `.settingRow.settingLinkRow`「更改主页面壁纸」；两处右侧都是 `chevron-right`。
- 2.63 交互：当前没有背景 → 直接触发隐藏 input 拉起选图；已有背景 → 弹 `#backgroundChoiceModal`（沿用 `.modalMask` + `.modalBox`，标题 + 三个整行按钮纵向排列），「选择图片」重新选、「恢复默认」删掉固定 id 记录 + 清 `backgroundUrls` + 立刻 `renderBackgrounds()` 还原、「取消」不动；点遮罩也关。两个隐藏 input 都是 `accept="image/*"`、不带 `multiple`，change 里先 `value = ""` 再处理，同一张能连续选。
- 2.63 静默失败：非图片文件、解码失败、压缩异常、写库失败都直接 return，不弹窗、不留半截状态，原背景保持不变。
- 2.63 备份口径不变：完整备份带整个 `media`（含两张背景），轻量化仍排除 `media`；轻量文件恢复到没有背景的环境时 `loadBackgroundUrls()` 得到空串、背景层透明，不报错。导入时背景与头像一样按固定 id 覆盖，导入 / 迁移后重新读缓存并重绘。
- 2.63 验证：27 个 js 全部 `node --check` 通过；本地 http + 无头 Edge（390×844）实测无 console error、无 404、图标自检每次加载只输出一次；聊天页 / 主页面 / 设置页 / 聊天详情页正常；两张图保存后刷新仍在，恢复默认后记录与背景同时消失，清空 media 后刷新静默回落。

## 版本规划
- 2.2 ✅ 已发布
- 2.32 ✅ 已发布：底栏显示规则、导出全部数据移到设置页、修复重复判断、新增字卡按行输入
- 2.33 ✅ 已发布：单张字卡移动分组；修复“未分组”刷新丢失
- 2.331 ✅ 已发布：字卡页改“导入字卡”，选完文件立即导入并出统计弹窗；完整备份导入移到设置页
- 2.332 ✅ 已发布：导出文件名带日期，字卡导出 `wordCardsYYYYMMDD.json`，全部导出 `backupYYYYMMDD.json`
- 2.34 ✅ 已发布：分组区改造 —— 横向滑动槽、展开面板（重命名 / 上下移排序 / 删除三选一）；默认数据清掉测试字卡
- 2.35 ✅ 已发布：字卡编辑页查找（结果显示所属分组、点结果跳转并高亮定位、点空白解除）；字卡内容编辑；进入聊天页自动滚到最新消息
- 2.36 ✅ 已发布：字卡编辑页多选批量 —— 顶栏开关、点整卡切换选中、全选/取消全选、批量删除带条数确认、批量分组复用分组弹窗（拦同名新组与目标同源组）、退出时整区重画清掉勾选标记
- 2.37 ✅ 已发布：数据层类型化 —— 去重按类型、每个类型独立“未分组”、分组管理/排序/删除按类型、导入导出保留 type；顶部类型切换条（字卡可用，其余置灰）；每个类型记住各自当前分组；顺带修掉批量删除/弹窗下拉/塔罗重复消息/导入全部数据等 bug；字卡页导入导出按钮固定在底栏上方
- 2.371 ✅ 已发布：导入全部数据成功后的统计弹窗（分组/字卡新增与跳过、聊天天数与条数、设置已应用），预留其他类型/日记/图片的展示结构
- 2.41 ✅ 已发布：设置页改三标签（通用 / 聊天 / 系统）；通用放导出、导入全部数据，聊天放回复速度、回复条数、听 user 说完；速度两项改成可手动输入（只收数字和小数点，失焦校正）；修复底栏被顶下；settings 仓库 + IndexedDB 版本 3
- 2.42 进行中：发送真正读设置 —— 按 minCount–maxCount 随机条数并同批不重复、首条 minDelay–maxDelay 随机延时、后续每条间隔 0.5–1.5 秒、连发多批按队列排好；peerSend 固定一条、同样延时；「听 user 说完」留到 2.43
- 2.42.1 ✅ 已完成（待提交）：peer 正在输入提示 —— 批次开始排队时显示「peer正在输入中……」，最后一条落地后消失；连发按批次计数不闪断，空池与失败不显示；提示条不写入消息、不进导出
- 2.43 进行中：听 user 说完 —— 停手满 waitSeconds 才回；从最后一条消息起最多等 min(waitSeconds*3, 10) 秒兜底；等待中连发合并成一批只回一次；程序清空输入框不算打字；peerSend 不参与推迟
- 2.52 ✅ 已发布：多行自适应输入、浅灰白输入底栏、微信式左右气泡与灰块头像、塔罗卡片化、长按注释（三态菜单、隐藏持久化、自制弹窗）、user 注释清理；顺带修复退出选中误收起与刷新默认收起
- 2.53（并入 2.54）✅ 已发布：主页面手机桌面式排布、聊天详情页 user/peer 头像与称呼编辑，实际发布版本记为 2.54
- 2.54 ✅ 已发布：图标体系与界面外壳 —— 主页面桌面式排布、头像与称呼、`icons.js` 统一图标库、底栏选中态、按钮外观统一、导入导出入口合并；修复 peer 头像显示空白
- 2.55 ✅ 已发布：消息时间戳 + 视觉微调 + 查找聊天记录（含 2.551 / 2.552 / 2.553 三块）
- 2.551 ✅ 已发布：消息时间戳（`时:分`、同分钟同人合并、换人重标、跨天日期分隔、本年/非本年格式、塔罗同样显示、无 time 不伪造）+ 视觉微调（气泡宽度、消息区 10px 页边距、软件图标 65、小图标 22px、顶栏底栏浅灰、输入框圆角与边框）；顺带恢复丢失的图标占位与样式、再次删除「选择文件」、新增图标自检
- 2.552 ✅ 已发布：查找聊天记录 —— 入口整行、独立页面（浅灰顶栏、居中标题、年月按钮、周表、月历列表独立滚动）、月份从最早记录月连续到本月、无边框月份卡与横线、有/无记录黑灰区分、自动滚到今天、空态、日期格 `data-date`
- 2.553 ✅ 已发布：年月下拉选月（浮层、当前月高亮、选后滚动并同步文案、Esc/点空白关闭）、按日期跳转定位到当天第一条（不加高亮）、今天深绿圆白字、顶栏标题绝对居中；修掉跳转后仍停最新与气泡宽度只扣一侧
- 2.56 ✅ 已发布：引用功能 —— 编辑栏「引用」按钮与待发预览（可取消）、已发送消息的引用框显示在气泡上方、user 长按也能引用、peer 按概率随机引用历史消息（含塔罗快照）、引用样式变量集中
- 2.57 ✅ 已发布：信箱 —— 主页面入口、寄出/收到两页签与按月折叠列表、信封卡片（`clip-path` 封盖 + 心形状态）、信纸写信与读信弹窗、`letters` 仓库（DB v4）、寄出后 18–24 小时 peer 回信、每日来信按天补齐、user 回信后 8–12 小时 peer 留言、收到侧四态状态行
- 2.574 ✅ 已完成（待提交）：头像并入 media 仓库 —— `kind = "avatar"`、固定 id，幂等迁移 + 迁移前自动完整备份，兼容旧备份导入，完整备份含头像、轻量化仍不含媒体
- 2.575 ✅ 已完成（待提交）：备份完整性 —— 信件在启动与导出前都会先读库、导出清单写全五项、`BACKUP_STORES` 白名单 + 启动自检点名未覆盖仓库
- 2.581 ✅ 已完成（待提交）：聊天发图片 —— 上拉栏「图片」功能键、选图后自动收起、<200KB 不压缩否则 canvas 长边 1600 / JPEG 0.82、图片进 media 仓库消息只存 mediaId 与宽高、图片消息不裹气泡按比例显示、长按只给引用（引用文本「[图片]」）、计入正常消息与日历定位；点击放大留 2.582，翻页与圆点留 2.583
- 2.582 ✅ 已完成（待提交）：图片点开看大图 —— 独立黑底覆盖层（z-index 1600、contain 完整显示、四边安全区）、点图片 / 点空白 / Esc 关闭、打开期间拦掉背景滚动并在关闭时还原 `chatArea.scrollTop`、`bindNoteLongPress` 加可选 `onTap` 让轻点开预览而长按仍走引用、占位图无回调不弹层、加载失败收起图片只留一句提示
- 2.5821 ✅ 已完成（待提交）：图片默认尺寸偏大 —— 图片消息上限改为气泡最大宽度 × 0.75（`--msg-image-max-width`），原图更窄时不放大，全屏预览不受影响
- 2.583 ✅ 已完成（待提交）：上拉栏分页 —— 每页 8 个自动切页、两行固定高度、横向跟手拖动 + 1/4 页宽或快速甩动翻页并吸附、拖动超 10px 取消点击、底部 6px 圆点（当前页中灰）可点跳页、单页隐藏圆点
- 2.59 ✅ 已完成（待提交）：后台静音保活 —— db.js v7 补建 `audios` 仓库，首次生成 10 分钟 8-bit/8000Hz 单声道静音 WAV（约 4.8MB）按固定 id 存 Blob；`<audio loop playsinline preload="auto">` 走 objectURL 循环播放（不 muted、不设 mediaSession），关闭时 pause + revoke；启动自动播、被拒挂一次性手势监听、`visibilitychange` 回前台自动重播；系统页第一行加纯 CSS 滑槽开关 + 开启/关闭文字，状态存 `settings.keepAliveEnabled`（老备份缺键回落 false）；`audios` 列入 `REGENERABLE_STORES`，不进备份也不算自检漏项
- 2.6 ✅ 已完成（待提交）：后台消息通知 —— 新增 `sw.js`（无 fetch 缓存，只做显示通知 + 点通知回页面）、`NOTIFICATION_TYPES` 类型表、环境闸门与权限状态机、系统页「消息通知」行；`scheduleReplyBatch` 给每批发 id，`runReplyBatch` 在第一条落地时调 `notifyPeerBatchOnce()`，页面 hidden 且已授权才 `postMessage` 给 SW 显示，一批只一次、tag 用批次 id；标题取备注（空则退回 peer 名字）、正文「发来了消息」；iOS 需添加主屏幕并从中启动；页面被系统冻结时不发通知属系统限制
- 2.62 ✅ 已完成（待提交）：代码结构重构 —— 剩余 2120 行内联 JS 按职责拆成 26 个文件放进 `js/`（core / data / ui / pages / features / features/chat），index.html 从 2748 行降到 509 行、只剩结构 + script 清单；`style.css` 用 `index（未拆分版）.html` 的 `<style>` 区整段覆盖（1941 → 2169 行），补齐 `#imageViewer` / `#composerPager` / `#composerDots` / `.composerItemSquare` / `#letterReminderWheel` / `.switch` / `.settingLinkRow` / `.letterDate.letterDue` 等 2.58–2.61 样式，去掉 2.56.1 时代「引用框在气泡上方」的 12 行过期样式；仍用传统 `<script src>` 顺序加载（不用 ES module）、全局共享不收敛 namespace；合并重复启动（resize→renderHome / renderHome / hydrateIcons / checkIcons 只留在 boot.js）、删除空文件 `lenormand.js` 与两段「原后台静音保活 / 通知功能处」占位注释；`checkIcons` 通过只播报一次，避免各重绘点刷屏
- 2.63 ✅ 已完成（待提交）：背景图 —— 聊天背景与主页面壁纸存 `media` 固定 id（`chat-background` / `home-wallpaper`，kind `chatBackground` / `homeWallpaper`），压缩长边 1600 / JPEG 0.82 不裁剪，`backgroundUrls` 内存缓存；聊天页与主页面各一层绝对定位背景（z-index 0、内容层 1、cover 居中、不跟滚动、不吃点击）；时间戳与日期分隔加半透明白底 + 0.5px 淡描边；聊天详情页与设置通用页两个入口，已有背景时弹「选择图片 / 恢复默认 / 取消」小窗；恢复默认删记录 + 清缓存 + 立刻还原；轻量恢复缺 media 时背景静默为空；新增 `js/features/background.js`（27 个 script）
- 2.62 保留的预留位（用户明确要求留着，别当垃圾删）：隐藏的 `#peerSend` 与 `peerSendOne()`、`#chatDetailActionsBlock` 占位按钮区、`#chatDetailNestedEntries`、`#exportSingleArea`、表情包与录音的 alert 入口
- 2.58 聊天区图片：2.581 发送与显示 ✅ 已完成（待提交），2.582 点开看大图 ✅ 已完成（待提交），2.5821 图片宽度改为气泡最大宽度 × 3/4 ✅ 已完成（待提交），2.583 上拉栏翻页与圆点 ✅ 已完成（待提交）
- 2.3x 必做项 ✅ 已完成（2.37）：字卡编辑界面要能容纳 collections 的多类型——字卡库→字卡、塔罗/雷诺曼卡片库→雷诺曼卡片、词典拼字库→词典拼字卡片，以及以后的表情包库等。当前不必全部实现，但界面和数据结构不能写死成只有字卡，要给后续加类型留余地、减少返工；各类型都遵从现有抽卡规则
- 2.4 设置：peer 回复节奏（2.41 做界面与读写，2.42 接管发送，2.43 做「听 user 说完」）
  - 回复条数：最少发送 / 最多发送加减控件，范围 1–10，默认最少 1、最多 3；一次回复多条，同批不重复
  - 「听 user 说完」：user 发送后如继续输入，peer 先不回复；停止输入满 x 秒才回复，默认 1 秒、可调
  - 最快 / 最慢回复时间
  - 已定规则：有最长等待兜底，避免一直不回；回复被推迟时以最后一次输入为准，只回一次；两次 user 消息之间隔得久、没被推迟时，照常各回一次
- 2.5 适配打磨：手机与 Safari（页面缩放、键盘遮挡、注释手势）
- 3.0 前置项 ✅ 已完成：导入格式兼容外部回复软件（customReplyGroups / items，多余属性忽略不报错）
- 3.0 demo 收口：部署 GitHub Pages，能在手机 Safari 上正常使用
- 4.0+ 远期：雷诺曼、表情包、日记、信件、头像背景、气泡美化、多设备同步

## 抽卡规则
- 总库平等随机：字卡和塔罗拼成一个大池，每条概率相等
- 抽到塔罗再 50% 决定正逆位
- 不做抽卡概率设置

## 协作习惯
- 只有用户说“我休息了”，才代表这次工作结束，此时总结工作日志写入 README.md；其他任何时候都不写工作日志
- 用户说“我休息好了，开工” → 恢复给代码和修改意见
- 给代码时，逐段解释写在代码后面的注释里
- 卡住时让用户贴代码 + 控制台红字
- 讲人话，别堆术语
- 改文件前先把改动说清楚、等用户拍板再动手；用户已授权直接编辑 index.html / db.js / d/notes.md（notes 只在版本更替或需求变更时更新）
- 一个小版本一个小版本地推进，不一次性铺开
- notes.md 只在每次小版本更替时更新（个位、十分位、百分位，如 2.3 → 2.33 → 2.331），平时不随手更新
- 每天用户说“开工”后，先读 notes.md 和 README.md，重点看协作规则和下一步规划
- 两份文档分工：notes.md 是协作总则，只在版本更替时更新；README.md 是工作日志，只在“我休息了”时追加
- 每个版本完成后、给出下一版本代码之前，提醒用户 git push
- 制作新功能时，创建新的 .js 文件；更改已有功能时，在该功能对应的 .js 文件中更改

## 防丢失约定
- 改动只做局部替换，不整段重写文件；改完先确认原有结构、id、事件绑定还在
- 每次 push 前刷新页面，看控制台是否输出「图标自检通过」；出现「未知图标键 / 缺少图标占位」先修再提交
- 发现按钮没有图标，先查三处：HTML 的 `data-icon` 占位、`.btnIcon` 等图标样式、`hydrateIcons` 是否在该重绘点被调用

## 踩过的坑
- 大括号成对，函数没闭合会导致按钮没反应但不报错
- HTML 的 `</div>` 要配平：父容器提前闭合会把底栏挤进别的容器里，直接看不见
- 一个 id 拼错或元素不存在，`addEventListener` 就报 null，并且它后面的所有监听都不会绑上
- `createObjectURL` 别拼错
- `await` 只能在 `async` 函数里
- 新建文件第一行别留隐藏字符，`//` 少斜杠会让整个文件不执行
- 导入时只覆盖文件里有的字段，别无条件存空值
- 页面加载恢复统一走 `renderMessages()`，别手动拼 div
- `#chatPage` 的 `display: flex` 要放在 `.active` 里，否则永远显示
- 编辑器里的旧缓冲区会把磁盘文件整体覆盖：2.57 期间 `index.html` 就这样被写回成 2.56 之前的版本，2.57.2 / 2.57.3 全部丢失，最后靠 `git checkout -- index.html` 回到 2.57.1 的提交再重做；教训是改完先刷新页面确认落盘，再让编辑器保存，并且一个版本做完就及时 commit
- 拆文件时整段漏搬函数不会报语法错，只会在运行时炸：2.62 拆之前 `renderChatDetailForm` / `openNameModal` / `closeNameModal` / `confirmNameModal` / `applyAvatarImage` 五个函数在「已拆好」的版本里根本不存在，`closeNameModal` 作为值传给 addEventListener 时直接 ReferenceError，后面整段内联脚本全不执行（首页图标还在，但聊天页、日历、信箱全是死的）。教训：搬完做一次「未拆分版声明集合 − 现文件声明集合」的差集核对，差集必须为空；再跑一次同名 `const/let` 跨文件重复检查
