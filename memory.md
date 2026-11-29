# memory.md — 项目实现备忘录

> 目的：记录本项目所有实现方式。新会话先读本文件，避免重复探索代码。
> **每次改完代码必须顺手更新本文件**（变更点 + 版本号）。
> 最后更新：**v2.14.0**（可点日期和弹窗）。
> 下文「旧行号」来自拆分前的单文件页面，v2.13.0 起以文件名为准，不要再按 mobile.html 的旧行号改代码。

## 零、当前结构（v2.13.0）
- 版本：`2.14.0` / versionCode `58` / `sw.js` 缓存名 `calendar-v58`。三处必须一起改：`js/app.js` 的 `APP_VERSION` 与 `APP_VERSION_CODE`、`version.json`、`sw.js` 的 `CACHE`。
- 月历格子：`renderCalendar()` 给能点的日子加 `is-open`（今天和以后），给过去的日子和上下月溢出格子加 `is-closed`。样式在 `css/theme.css` 末尾的 `#daysGrid .day`。不能点的格子 `cursor: default`、约 0.38 透明度、没有 hover。
- 弹窗：静态弹窗和脚本里临时创建的弹窗都用 `.modal-overlay.active` + `.modal` / `.modal-head` / `.modal-body` / `.modal-actions`。手机（`body.page-mobile`）从底部升起，桌面居中。主按钮 `.btn-primary`，取消是描边，删除是 `.btn-danger`。
- 纯静态 PWA，GitHub Pages：https://deliciouskfc.github.io/calendar-reminder/
- **两个入口，一套逻辑**
  - `index.html`：桌面。`<head>` 里一段内联脚本把 iOS / Android 转到 `mobile.html`（`sessionStorage.forceDesktop` 可留在桌面）
  - `mobile.html`：手机。`<html data-page="mobile">`、`<body class="page-mobile">`
  - 两页的 DOM 骨架相同（表单、弹窗、按钮 id 保持一致）。差异只在设备跳转和 `page-mobile` 布局
- 样式：`css/app.css`（布局，含 `body.page-mobile` 单列 / 平板横屏双栏）+ `css/theme.css`（配色、字号、留白）。先 app 后 theme
- 脚本（经典 script，不是 module；`let` 不能跨文件）：
  - `js/model.js` → 全局 `CalendarModel`。纯函数：接纳旧 JSON、展示用视图、校验并生成要写入的字段
  - `js/app.js` → 校历、渲染、拖拽、账户、课件、留言、提醒。顶层状态 `events` / `courses` / `sb` 都在这里
- 数据仍是整包 JSON，**不改 Supabase 表结构**：
  - localStorage `calendar_events_v5` = `{ events, courses }`
  - `timetables.data` = `{ events, courses, savedAt }`
  - 载入用 `CalendarModel.adoptTimetable`，**不给旧记录补 notes / allDay**，避免一登录就把整包写回云端
  - 只有用户保存某一条时，才把 `notes`、`allDay` 写进那一条
- 事件类型 `type`：`event` | `exam` | `deadline`。课程仍是另一数组，按 `weekday` 每周重复
- 全天：`allDay: true`，同时存 `start: "00:00"`、`end: "23:59"`，旧客户端要求结束晚于开始时仍能过。界面显示「全天」，不画进课表格子，放在表头。提醒锚点当天 09:00
- 截止：可以只有一个时刻（`end === start`），或勾选全天。普通事项仍要求结束晚于开始
- 备注：`notes` 字符串，课程和事项都有
- 微信提醒：`check.py` 读仓库 `schedule.json`。主人账户保存后，`syncScheduleJsonToRepo()`（桌面和手机都会走，需本机 `calendar_gh_token`）把 `courses` 和 `events` 写回该文件。全天日程在 09:00 前 30 分钟内推送。没有 token 时静默跳过，不碰数据库
- 测试：`node tests/model.test.js`，`python3 tests/test_check.py`

## 一、项目概览
- 纯静态 PWA 课程表/日历提醒应用，部署 GitHub Pages：https://deliciouskfc.github.io/calendar-reminder/
- git push main → 自动上线。后台任务由 GitHub Actions 承担（提醒推送、APK 构建）
- **v2.0.0 起有后端：Supabase**（账户 + 课表云存储，见「三之二」节）；其余静态能力不变
- 电脑端 = index.html，手机端 = mobile.html（两页完全独立、各自内联 JS/CSS，改功能需同步改两处）
- **设备路由（v1.4.1）**：index.html `<head>` 内联脚本把 iOS（含 iPadOS 伪装 Mac UA：platform==='MacIntel' && maxTouchPoints>1）和 Android 重定向到 `./mobile.html`（保 hash，sessionStorage.forceDesktop 可逃逸）。manifest start_url 是 ./index.html，所以 PWA 首页也会走此路由
- 课件文件功能**只在 mobile.html**（桌面版无此功能，触屏设备一律路由到手机版）
- 浏览器数据存 localStorage 做本机缓存；**v2.0.0 起课表经 Supabase 跨设备同步**（未登录不可见）；schedule.json 是提醒脚本的数据源（v2.0.0 起由主人账户改课时自动更新）

## 二、文件清单
| 文件 | 作用 |
|---|---|
| index.html | 电脑端单页（月历 + 事件列表 + 校历） |
| mobile.html | 手机端单页（月历 + 周课表 + 加退课 + 拖拽 + 底部弹窗） |
| sw.js | Service Worker，`CACHE = 'calendar-vN'`，**每次发版 +1**，自动删旧缓存 |
| version.json | `{version, versionCode, downloadUrl, updateLog, forceUpdate}`，应用内检查更新 |
| check.py | 服务端提醒脚本：读 schedule.json，30 分钟内开始的课程/事件 → WxPusher 微信推送 |
| schedule.json | 提醒脚本用课表副本（手动维护，与网页 localStorage 不联动） |
| .github/workflows/notify.yml | cron `*/10 * * * *` 跑 check.py（注意 Actions 免费版有几分钟延迟） |
| .github/workflows/build-apk.yml | 构建 APK（app-release-signed.apk） |
| manifest.json, icon-192/512.png, crest.png, twa-config.json | PWA/图标资源 |
| memory.md | 本备忘录 |

## 三、数据模型（两页一致）
- localStorage key：`'calendar_events_v5'`（STORAGE_KEY），结构 `{ events: [], courses: [] }`
- 载入失败/为空 → 回退 `DEFAULT_EVENTS` / `DEFAULT_COURSES`（mobile.html 1135-1145 附近）
- **course 字段**：`id, name, weekday(1=周一..7=周日), start, end, location, type('Lecture'/'Tutorial'), instructor, crn, url(课件链接)`
- **event 字段**：`id, title, date(YYYY-MM-DD), start, end, type('exam'|'event'), location, remind(提前分钟), url`
- 工具函数（mobile.html ~1252）：`pad, dateKey, uuid, escapeHtml, timeToMinutes`
- **课件文件存储（IndexedDB，仅 mobile.html）**：库 `calendar_files_v1`（版本 1）、store `files`（keyPath 'id'）
  - 记录：`{id, courseId, fileKey, name, type, size, blob(Blob 原样存), addedAt}`
  - **关联 key（v1.4.2）**：课件按"课程 section"共享——`courseKey(c)` = 课程名转大写 + 去空格/连字符/括号（'CSC 1001-L02' → 'CSC1001L02'）。同一 section 的所有周次时间段共享同一份课件；不同 section（L02 vs T04）互不混淆。`fileRecordKey(f)` 兼容旧记录（无 fileKey 时用 courseId 反查）。筛选/角标/清理全部用 key 匹配，不再用 courseId
  - helper（mobile.html ~1400）：`courseKey / fileRecordKey / openFileDB / fileDb(mode,fn) / dbAddFiles / dbGetAllFiles / dbDeleteFile`
  - `saveData()` 末尾调用 `pruneOrphanFiles()` 自动清理无主附件（key 不在任何课程中）
  - 弹窗 `#fileOverlay`（底部 sheet，复用 .modal-overlay/.modal）：`openFileSheet(course)` → 列表（图标按扩展名着色）+ 打开（createObjectURL 新标签）+ 删除；`navigator.storage.persist()` 申请持久化配额，`storage.estimate()` 显示用量；单文件上限 100MB
  - 课表角标：`renderSchedule()` 末尾调 `decorateAttachmentBadges()`，给有课件的课程块加 `.cc-file-badge`（📄N，按 section key 计数，该 section 每个时间段都有角标）；`attachCountsDirty` 脏标记控制重查
  - **跨设备云同步（v1.5.0，GitHub 仓库当免费网盘）**：
    - 存储：仓库 `deliciouskfc/calendar-reminder` 的 `cloud-files/{uuid}`（文件二进制）+ `cloud-files/manifest.json`（清单 {files:[{id,fileKey,name,type,size,uploadedAt}]}）
    - Token：localStorage `calendar_gh_token`；课件弹窗内 cloudBar「连接 GitHub」→ prompt 粘贴 Fine-grained PAT（Contents 读写）→ GET /repos 验证；「断开」清除。上传/删除需要 Token（一个主设备配置即可）；下载走 raw.githubusercontent.com **无需 Token**（公开仓库）
    - 流程：添加文件后自动 `uploadPendingToCloud()`（清单不在本地/未同步的都传）；启动时后台 `syncFromCloud()` 按清单 diff 下载本机缺的文件（记录带 cloud:true，pruneOrphanFiles 跳过云端文件防止与删除流程拉扯）；删除时若有 Token 同步删云端文件并重写清单，无 Token 仅删本机并提示
    - `cloudSyncing` 互斥标志防并发；写入清单用 Contents API PUT（带旧 sha）
    - **一键云同步（v1.5.1）**：课表工具栏（撤销/退课/加课旁）渐变色「☁️ 云同步」按钮（#cloudSyncBtn）→ `cloudSyncAll()`：先 `uploadPendingToCloud()`（返回 {uploaded}，toast 由调用方处理）再 `syncFromCloud()`，结果合并 toast；按钮 .syncing 类有 ☁️ 浮动动画；`cloudSyncAllBusy` 防连点
    - 注意：公开仓库的课件文件是公开可访问的（URL 含 uuid 较难猜但非私密）

## 三之二、账户系统（v2.0.0，Supabase）
- **Supabase 项目**：ref `ygzgdtfkitymxhxuyrjt`（Singapore），URL `https://ygzgdtfkitymxhxuyrjt.supabase.co`
  - 前端公开配置（两页顶部）：`SUPABASE_URL` + `SUPABASE_ANON_KEY`（`sb_publishable_RlsFCT7-WgItjCEv6DAYgg_oRCzwuZq`，新式 publishable key，可公开）
  - Auth 设置：`mailer_autoconfirm=true`（关闭邮箱验证，注册即用；经 Management API PATCH /config/auth 设置）
  - **表 `public.user_settings`**（v2.2.0 新增）：`user_id uuid PK→auth.users(id) on delete cascade`、`calendar jsonb default '{}'`、`updated_at timestamptz default now()`；RLS 开启，策略 own select/insert/update。存每用户自定义校历（semesters/holidays/examPeriods/makeupDays）。新用户首次登录自动初始化 DEFAULT_CALENDAR 到此表
  - **v2.0.0→v2.1.0 迁移**：旧 PK 约束 drop，加 id 列 + name 列 + saved_at 列，PK 改为 id，建 user_id 索引；旧单行自动变成"我的课表"
  - SDK：`<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2">`（jsDelivr 国内可达），全局 `sb = window.supabase.createClient(URL, KEY)`
- **核心常量/全局**（两页顶部基础数据区）：`SUPABASE_READY`（URL/KEY 含 '__' 占位符则 false → 本地模式跳过账户）、`OWNER_EMAIL='2214077724@qq.com'`、`UNLOCK_KEY='calendar_unlocked'`(sessionStorage)、`LAST_EMAIL_KEY`、`LAST_SAVED_AT_KEY='calendar_last_saved_at_'`（v2.1.0 改成 per-timetable：+timetableId 后缀）、`ACTIVE_TT_KEY='calendar_active_tt_'`（+userId，记当前激活课表 id）、`let sb/currentUser/cloudPushTimer/timetables/activeTimetableId`
- **账户块函数**（两页尾部，replace 了 v1.6.0 本地密码锁）：`hideLock / authErr / authBusy / renderAuth('login'|'register') / doAuth / renderUnlock / enterApp / loadCalendarFromCloud / saveCalendarToCloud / openCalendarSettings / renderHolidayList / loadAccountData / switchTimetable(id,opts) / createTimetable(name,data) / deleteTimetable(id) / renameTimetable(id) / renderTimetableSwitcher() / scheduleCloudPush(immediate) / pushTimetableToCloud / doLogout / updateAccountBar / initAccount(IIFE)`；mobile.html 额外有 `syncScheduleJsonToRepo()`
- **启动判定（initAccount）**：无 Supabase/未配置 → sb=null 本地模式（updateAccountBar 隐藏退出按钮）；有 session + sessionStorage UNLOCK 标记 → 直接进应用并 loadAccountData；有 session 无标记 → renderUnlock（重新输密码，signInWithPassword 验证）；无 session → renderAuth('login')
- **注册**：邮箱 + 两遍密码（≥6 位，不一致提示），signUp；`!data.session` → 提示需邮箱验证（现项目已关验证不会发生）
- **数据同步（v2.1.0 多课表）**：`saveData()` 末尾 `if (sb && currentUser) scheduleCloudPush()`（900ms 防抖）→ `pushTimetableToCloud()`：`update {data:{events,courses,savedAt}, saved_at, updated_at} where id=activeTimetableId`（不再 upsert user_id），savedAt 写 `localStorage[LAST_SAVED_AT_KEY+activeTimetableId]`
- **多课表操作**：`loadAccountData` 拉 user 的所有行（按 updated_at desc）→ 若空且本机有非默认数据 → createTimetable('我的课表', 本机数据)；否则选 ACTIVE_TT_KEY 记录的或最新一行 → `switchTimetable`。`switchTimetable(id,{silent})` 比较 saved_at 与本地 → 较新者应用，更新 activeTimetableId + localStorage，renderTimetableSwitcher。`createTimetable` insert 一行新空表并切过去。`deleteTimetable` 删除并切到第一个（最后一个不允许删）。`renameTimetable` 用 prompt 输入新名。所有操作通过 Supabase REST 完成，UI 同步刷新
- **校历云端化（v2.2.0）**：`const SEMESTERS/EXAM_PERIODS/HOLIDAYS/MAKEUP_DAYS` 改成 `let`（可在运行时被云端覆盖）；`DEFAULT_CALENDAR` const 保存原始默认值（深拷贝）。`enterApp()` 和 `initAccount()` 里在 `loadAccountData()` 前先 `await loadCalendarFromCloud()`：select user_settings.calendar，若有则覆盖四个变量，若无则 `saveCalendarToCloud()` 初始化默认值到云端。`openCalendarSettings()` 创建 #calSettingsModal 弹窗，renderHolidayList() 渲染节假日列表（✕删除），底部表单添加（name+start+end → push+sort+save+renderCalendar），重置按钮恢复 DEFAULT_CALENDAR。📅 按钮 #calSettingsBtn 在 schedule-tools 工具栏，renderTimetableSwitcher 控制显示
- **冲突策略（loadAccountData）**：云端 savedAt > 本地 → 应用云端数据（events/courses 替换 + saveData + 三渲染 + toast ⬇️已同步）；本地较新 → 立即 push；云端无行 → 若本机有非默认数据且未拒绝过 → confirm 导入（拒绝记 `calendar_import_declined_<uid>` 不再问）
- **主人联动**：`currentUser.email === OWNER_EMAIL` 时每次成功 push 后 `syncScheduleJsonToRepo()`（仅 mobile）：GET 仓库 schedule.json（用课件功能的 ghToken/ghHeaders）→ 只替换 courses 数组（映射 name/weekday/start/end/location/type）→ PUT 回写（带 sha）→ toast ☁️，保证 WxPusher 提醒数据源最新
- **UI**：登录/注册用旧锁屏 overlay（#lockOverlay）+ .lock-card 样式；新增 .auth-tabs/.auth-tab 选项卡、.account-bar（更新日志弹窗内 👤 邮箱 + ⏻ 退出登录按钮，登录时才显示）；unlock 屏有「退出登录，切换账号」；课表工具栏 `#tutorialBtn`（❓，始终可见）→ `openTutorial()` 弹出使用教程弹窗（10 个章节：加课/退课/拖动/撤销/多课表/课件/云同步/校历/账户/检查更新）
- **v2.1.0 课表工具栏新增控件**（两页 schedule-tools 内，登录后显示）：`#ttSelect`（下拉切换课表，class .tt-select）+ `#ttNewBtn`（＋新建）+ `#ttRenameBtn`（✏️重命名，prompt 输入）+ `#ttDeleteBtn`（🗑删除，confirm 后 delete from Supabase，最后一个不允许删）+ `#logoutBtn2`（⏻显眼退出登录按钮，调 doLogout）。`renderTimetableSwitcher()` 控制可见性和填充 select options
- **忘记密码**：登录页 authForgot → `sb.auth.resetPasswordForEmail`（Supabase 内置 SMTP 免费额度 2-4 封/小时）
- **v2.1.1 新账户空白起步**：`loadData()` 不再预置 DEFAULT_EVENTS/DEFAULT_COURSES（新设备 localStorage 为空时 events/courses 保持空数组）；`loadAccountData` 的 `hasLocal` 改为 `events.length > 0 || courses.length > 0`（避免空 saveData 触发误判有本地数据要导入）。新注册账户打开即空白课表（"空白课表"），云端行 `n_events=0, n_courses=0`，不再看到 CSC/ECO 默认课表，不再弹"是否导入"对话框
- **Management API（PAT sbp_… 用户已提供，建议已让用户 revoke）**：POST /v1/projects/{ref}/database/query 跑 SQL；PATCH /v1/projects/{ref}/config/auth 改 Auth 设置
- **实测通过**：注册（自动确认）、云端写入/读回、错误密码拦截、解锁后云端加载、同会话免锁、登出重登、桌面版同套账户；jsDelivr CDN 加载正常

## 四、校历逻辑（mobile.html ~1158-1250）
- 常量表：`SEMESTERS`（含 type:'independent' 独立探索期）、`EXAM_PERIODS`、`HOLIDAYS`、`MAKEUP_DAYS`（{date, weekdayAs: 补课按周几上}）
- `getDateInfo(d)` → `{semester, week, holiday, makeup, exam, independent}`；`hasSchool(d)` = 额外判断假期/考试期/探索期
- 周次计算：学期起始日回溯到当周周一，`Math.round(周一差/7天)+1`
- 补课日：日历视图把 `makeup.weekdayAs` 对应星期的课程渲染到补课日列

## 五、渲染与交互（mobile.html，行号约值，改动后更新）
- 视图渲染：`renderCalendar / renderEventsList / renderSchedule / renderLegend`；课程块 `renderCourseBlock(1626)`（超出生课时间窗 TT_START/END_MIN 直接不渲染）
- 课表课程块点击 → `showPopupCourseMenu`（**async**，会查 IndexedDB 统计课件数，菜单含 📎课件文件(N) / 🔗课件链接 / ✏️编辑 / 🗑删除，data-act='files' → openFileSheet）；事件块 → `showPopupEventMenu`
  - popup 菜单 = `#popupMenu` 容器 innerHTML 重建，`.pm-item` + `data-act` 委托；`positionPopup` 定位在点击处
  - document click/scroll/resize 自动 `hidePopup()`（2119-2121）
- 编辑弹窗 `openModal(event, course)(1735)`：`editingId/editingKind` 区分类型，closeModal(1803)；遮罩点击关闭(2238)
- 加课表单：星期**多选 chips**（周一~周日），选多天生成多门同名课（v1.3.2）
- 拖拽换位：`startCourseDrag`，拖前快照进 `undoStack`（可多次撤销），拖到占用格互换 weekday/start/end
  - **长按触发（v1.4.1）**：触摸必须按住 280ms（HOLD_MS）才激活拖拽（带 navigator.vibrate 震动），未激活时手指移动 >12px（MOVE_TOL）= 正常滚动，取消拖拽并置 justDraggedAt 抑制 click；激活后 touchmove preventDefault 阻止滚动。鼠标 pointerType='mouse' 保持即时拖拽。配套 CSS：`.tt-course { touch-action: pan-y; -webkit-touch-callout: none; }`（原来是 none，会完全封死从课程块起的滚动）
- 提醒：`updateReminderStatus(2147)`、`checkReminders` 每 15s(2364)、`new Notification`（需页面前台 + 权限；iOS 需 PWA 添加到主屏）
- 电脑端差异：日历视图**不显示课程标签**（只显示考试/事件），课程管理在课表/退课列表

## 六、发版流程（每次新功能必做）
1. 改代码（功能通常两页都要同步）
2. 两页各自改：`APP_VERSION` / `APP_VERSION_CODE` / `CHANGELOG` 数组头部加新条目
3. sw.js：`CACHE = 'calendar-v(N+1)'`（**必须与 versionCode 一致**：'calendar-v' + versionCode，两页的缓存清理逻辑依赖这个规则）
4. version.json：version / versionCode / updateLog
5. git commit + push（push 即上线，无需其他操作）

## 六·一、版本更新机制（v1.4.1）
- 自动检查：两页启动 2 秒后 `checkForUpdate()`，fetch version.json（?t= 防缓存），versionCode 或 version 更新 → `showUpdateDialog`（稍后/立即更新）
- 手动检查：更新日志弹窗内「🔄 检查更新」按钮（`btn btn-update` 紫色渐变高亮款，两页均有）→ `manualCheckUpdate(btn)`，发现新版**直接自动** `applyWebUpdate()`（清空全部 caches + reg.update() + reload）；已是最新 → showToast
- `applyWebUpdate()`：网页 / iOS PWA 的更新方式；Android standalone 仍走 APK 下载（downloadUrl）
- **sw.js fetch 策略**：页面导航（mode==='navigate' 或 accept 含 text/html）= 网络优先，离线回退缓存；其他资源 = 缓存优先回填。发版后一次刷新即见新版
- 两页各有缓存清理：只保留 `'calendar-v' + APP_VERSION_CODE`（v1.4.1 修复了硬编码 calendar-v3 会误删当前缓存的旧 bug）

## 七、服务端提醒
- check.py：`load_schedule()` 读 schedule.json → `find_upcoming()` 找 30 分钟内开始的项 → `push()` 走 WxPusher（SPT：env `WXPUSHER_SPT`，默认含 SPT）
- 校历判断与前端一致（is_holiday / is_exam_period / get_school_day）

## 八、已踩坑/教训
- 浏览器 Notification 齐后台标签页会暂停定时器 → 提醒主要靠 WxPusher 服务端推送兜底
- iOS Safari 必须以 PWA"添加到主屏幕"才能收到网页通知
- GitHub Actions 免费版 cron 有几分钟延迟，测试课程开始时间要留余量
- 学校邮箱（CUHK-SZ）集成不可行：租户禁止第一方应用 OAuth 同意（AADSTS65002），用户也无权注册 Azure 应用；网易邮箱无公开 API。**邮箱功能已在 e1c602f 整体移除，勿再实现**
- 拖拽结束后 350ms 内忽略 click（justDraggedAt），防止拖完误开弹窗

## 九、版本历史
- v1.0.0 (09-07)：首版
- v1.1.0/v1.1.1 (09-07)：课程数据修正 / 图标修复
- v1.2.0 (09-08)：拖拽换位、一键退/加课、更新日志
- v1.3.0~v1.3.2 (09-08)：加课表单化、拖拽撤销、星期多选
- v1.4.0（邮箱，已回退删除）
- v1.4.0 (09-08)：**课程关联本地课件文件**（手机端 IndexedDB，见"三、数据模型"）— 复用了回退前的版本号
- v1.4.1 (09-08)：iPad/Android 自动路由到手机版；更新日志弹窗加「🔄 检查更新」（发现新版自动更新）；拖拽改长按 280ms 触发；修 iOS PWA 更新误跳 APK bug；sw.js 页面改网络优先；修 calendar-v3 硬编码缓存清理 bug
- v1.4.2 (09-08)：课件改按课程 section 共享（courseKey 归一化名字）；检查更新按钮美化
- v1.5.0 (09-08)：**跨设备课件云同步**（GitHub 仓库 cloud-files/ 存储，见"三、数据模型"）
- v1.5.1 (09-08)：课表主界面一键「☁️ 云同步」按钮
- v1.6.0 (09-08)：**应用密码锁**（两页通用）：`calendar_pw_hash`（SHA-256 hex，`sha256Hex()`，非安全上下文有 djb2 兜底 'fb' 前缀）+ `calendar_unlocked`（sessionStorage 会话免锁）。`initLock()` IIFE 同步启动（body 顶部静态 #lockOverlay + script 末尾渲染）：无 hash → setup 模式（两输入框，两遍校验 + 最少 4 位）；有 hash 且会话未解锁 → unlock 模式（单输入框 + 忘记密码重置链接，双 confirm 后 localStorage.clear()+IDB 删除+reload）。锁屏渐变背景 #4f8ef7→#6a4f9e
- v2.4.0 (09-08)：**留言板**（Supabase `messages` 表 + RLS，见 supabase_message_board.sql）：管理员（2214077724@qq.com / 3057278447@qq.com，`is_admin()` security definer 按 auth.users 邮箱判断）可给任何用户留言、通过 `list_all_users()` RPC 查看所有注册账户及只读课表（timetables/user_settings 加管理员 select 策略）；普通用户可回复 + `list_admins()` 联系管理员；未读角标 60s 轮询；入口在「☰ 更多」菜单
- v2.13.0：桌面/手机共用 `css/` 与 `js/app.js`；`js/model.js` 负责日程与课程的兼容读取。新增备注、全天、截止。微信提醒同步 `schedule.json` 的 events。见文首「零、当前结构」
- 当前版本：v2.13.0 / versionCode 57 / sw cache calendar-v57
