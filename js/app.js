
/* ================================================================
   应用逻辑（桌面 index.html 与手机 mobile.html 共用）
   数据形状与校验在 js/model.js（CalendarModel）。
   顶层 let/const 只在本文件可见，所以渲染、账户、提醒留在这里。
================================================================ */
const APP_VERSION = '2.15.1';
const APP_VERSION_CODE = 60;
if (!window.CalendarModel) throw new Error('js/model.js 未加载');
const Model = window.CalendarModel;
const VERSION_CHECK_URL = './version.json';
const STORAGE_KEY = 'calendar_events_v5';
/* 账户系统（Supabase）——部署时填入项目 URL 和 anon key；未填则自动跳过账户功能 */
const SUPABASE_URL = 'https://ygzgdtfkitymxhxuyrjt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_RlsFCT7-WgItjCEv6DAYgg_oRCzwuZq';
const SUPABASE_READY = !SUPABASE_URL.includes('__') && !SUPABASE_ANON_KEY.includes('__');
const OWNER_EMAIL = '2214077724@qq.com';
const UNLOCK_KEY = 'calendar_unlocked';
const LAST_EMAIL_KEY = 'calendar_last_email';
const STAY_KEY = 'calendar_stay_logged_in'; // 保持登录：下次打开免输密码
const LAST_SAVED_AT_KEY = 'calendar_last_saved_at_';   // + timetableId
const ACTIVE_TT_KEY = 'calendar_active_tt_';            // + userId
let sb = null;            // Supabase 客户端
let currentUser = null;   // 当前登录账户 { id, email }
let cloudPushTimer = null;
let timetables = [];      // 该账户的所有课表
let activeTimetableId = null;
let events = [];        // 日程事件（exam / event，含具体日期）
let courses = [];       // 课程（course，按 weekday 重复）
let currentView = new Date();
let selectedDate = new Date(currentView);
let editingId = null;
let editingKind = null; // 'event' | 'course'
let scheduleWeekOffset = 0;

// 课表拖拽换位所需的全局状态
let ttLayout = null;          // renderSchedule 时更新
let justDraggedAt = 0;        // 拖拽结束后短暂屏蔽 click
const WEEKDAY_COLS = ['一','二','三','四','五','六','日']; // 0=周一..6=周日
// 拖拽撤销栈：每次拖拽前快照所有课程的 weekday/start/end
let undoStack = [];

// 更新日志
const CHANGELOG = [
  { version: 'v2.15.1', date: '2026-12-08', items: [
    '切换为暖阳亚麻与杏桃珊瑚温馨视觉风格，柔化圆角、卡片间距与柔和投影',
    '浅色「晨光暖白」与深色「暖炉可可」双主题同步调优，新增时段问候语与柔彩学科课表'
  ]},
  { version: 'v2.15.0', date: '2026-12-08', items: [
    '全新 Neo-Swiss 建筑感极简视觉系统，支持浅色画廊与深色黑曜石双主题一键切换',
    '重构月历与当日聚焦双栏布局：紧凑月份数字报头、大字号当日翻页卡与时长空档标签',
    '周课表按课程学科自动配色，并新增今日实时红色时间线',
    '重做登录页、开屏页与全套几何 SVG 图标及应用图标'
  ]},
  { version: 'v2.14.0', date: '2026-11-29', items: [
    '月历上能点的日期和不能点的日期分开：过去的日子和上下月溢出的格子变淡，且没有悬停',
    '新增和编辑弹窗改成统一的标题、表单和按钮，手机上从底部弹出'
  ]},
  { version: 'v2.13.0', date: '2026-11-29', items: [
    '桌面和手机改为共用样式与脚本，日程和课程的数据规则单独放在 js/model.js',
    '事项可以记备注，也可以设为全天或截止；旧课表缺这些字段时按原来的方式显示，不会改写未编辑的记录',
    '微信提醒会一并同步日程（含全天和截止），不再只推每周课程',
    '界面改为更疏朗的排版和沉稳配色'
  ]},
  { version: 'v2.12.0', date: '2026-09-16', items: [
    '新增「保持登录」：登录时勾选后，以后打开应用免输密码直接进入课表',
    '退出登录或切换账号会取消保持登录，下次需重新输密码'
  ]},
  { version: 'v2.11.6', date: '2026-09-09', items: [
    '性能优化：Supabase 库改为本站同域托管 + 离线缓存，不再卡在 jsdelivr CDN 加载',
    '新增 API 预连接，登录和云同步更快'
  ]},
  { version: 'v2.11.5', date: '2026-09-09', items: [
    'iPad/iPhone 上点击 PDF 等文件直接在 Safari 中预览打开（按钮显示「打开」）',
    '预览时可点右上角分享按钮「存储到文件」或用其他 App 打开'
  ]},
  { version: 'v2.11.4', date: '2026-09-09', items: [
    '留言图片消息新增「下载」按钮，可一键保存原图',
    '统一文件/图片下载方式，跨域也能正常下载并保留原文件名'
  ]},
  { version: 'v2.11.2', date: '2026-09-09', items: [
    '紧急修复：上一版一处语法错误导致开屏卡死',
    '新增独立兜底脚本：即使主脚本异常，开屏最多 6 秒自动消失'
  ]},
  { version: 'v2.11.1', date: '2026-09-09', items: [
    '用户管理从留言板底部移至「更多」菜单',
    '用户管理改为独立弹窗，不再被留言板轮询打断',
    '修复查看用户课表时被自动返回留言板主页的 bug'
  ]},
  { version: 'v2.11.0', date: '2026-09-09', items: [
    '留言板新增发送图片和文件功能',
    '支持图片/PDF/文档/压缩包等，单文件最大 50MB',
    '图片消息直接在气泡内预览，点击放大；文件可一键下载',
    '长按/右键文件消息可复制链接或转发给其他联系人'
  ]},
  { version: 'v2.10.1', date: '2026-09-09', items: [
    '留言板新增长按（手机）/ 右键（电脑）消息菜单',
    '一键复制留言内容到剪贴板',
    '转发留言给其他用户：自动带入「转发自某人」内容，可编辑后发送'
  ]},
  { version: 'v2.10.0', date: '2026-09-09', items: [
    '电脑端新增「课件文件」：点击课程块即可上传 PDF / PPT / DOC / 图片等，与手机端功能一致',
    '课件云存储改用 Supabase 云端：随账户自动跨设备同步，无需 GitHub Token，单文件支持到 50MB',
    '修复手机端上传课件「同步到云端失败」：旧 GitHub 仓库接口有 1MB 上限且需手动配置 Token，现已彻底移除'
  ]},
  { version: 'v2.9.2', date: '2026-09-09', items: [
    '新增横竖屏自适应：平板横屏左右双栏等高铺满，竖屏自动切为单列卡片布局（日期格子不再被拉得超高）',
    '修复电脑端「自定义开屏图标」等账户按钮在课表为空时不显示的问题——现在只要登录即可见'
  ]},
  { version: 'v2.9.1', date: '2026-09-09', items: [
    '修复平板横屏日历过扁：左月历与右侧当日详情两栏等高撑满，日期格子 6 行均分，不再挤在顶部',
    '课表工具栏新增「刷新课表」：一键强制从云端拉取当前账号课表与校历',
    '修复切换账号登录后仍显示上一个账号课表的问题：登录与刷新一律以云端数据为准覆盖本机'
  ]},
  { version: 'v2.9.0', date: '2026-09-09', items: [
    '开屏图标关联账户：登录后开屏动画显示该账户自己的图标，未上传则默认 CUHK 校徽；下次打开按"上一次登录的账户"显示',
    '「更多」新增「自定义开屏图标」：任选图片自动裁剪压缩上传，也可一键恢复默认',
    '日历改为左月历 + 右侧当日详情布局，不点选时右侧默认显示今天；桌面与平板横屏分栏更均匀（手机竖屏保持上下排列）'
  ]},
  { version: 'v2.8.1', date: '2026-09-08', items: [
    '删除留言权限收紧：仅 2214077724@qq.com（超级管理员）可长按/右键删除单条留言、清空会话及清空全部聊天记录',
    '服务端 RLS 策略同步收紧，其他管理员（含 3057278447）不再显示删除/清空按钮'
  ]},
  { version: 'v2.8.0', date: '2026-09-08', items: [
    '管理员可长按（手机）/右键（电脑）删除任意单条留言，双方界面实时同步消失',
    '管理员新增「清空」按钮：清空与某人的全部聊天；「清空全部」：一键清空自己的全部聊天记录（双确认）'
  ]},
  { version: 'v2.7.3', date: '2026-09-08', items: [
    '修复根因：Service Worker 误缓存了 Supabase API 响应，导致留言轮询永远读到旧数据（气泡消失、推送“失效”、重登才恢复均由此引起）',
    '现在 API 请求完全不经过离线缓存，仅缓存本站静态资源'
  ]},
  { version: 'v2.7.2', date: '2026-09-08', items: [
    '新增 Broadcast 即时通知通道（不依赖数据库复制，收发与已读秒级同步）',
    '修复兜底轮询只更新数据不刷新界面的问题，留言板列表/会话视图都会自动刷新'
  ]},
  { version: 'v2.7.1', date: '2026-09-08', items: [
    '修复实时推送不生效的问题：显式携带登录令牌订阅通道，令牌刷新后自动同步',
    '留言板底部新增推送连接状态显示，推送断开自动重连'
  ]},
  { version: 'v2.7.0', date: '2026-09-08', items: [
    '留言改为服务器实时推送（Supabase Realtime）：对方发送/已读即刻同步，无需等待轮询',
    '修复退出留言板后气泡消失的问题',
    '轮询降为兜底机制（留言板打开 3 秒 / 关闭 15 秒），需在 Supabase 执行 realtime SQL'
  ]},
  { version: 'v2.6.2', date: '2026-09-08', items: [
    '修复发送后气泡短暂显示又消失的问题：改用纯写入模式，写库失败时气泡也不消失'
  ]},
  { version: 'v2.6.1', date: '2026-09-08', items: [
    '发送的气泡在点下瞬间立即显示（不等网络请求），后台写库后自动替换为正式记录',
    '留言板打开期间轮询加快到 1 秒，关闭后自动降回 10 秒'
  ]},
  { version: 'v2.6.0', date: '2026-09-08', items: [
    '我发出的留言显示「已读 / 未读」状态（绿色 = 对方已看）',
    '打开会话或会话停留时，收到的新留言自动标记已读，红点即时消失'
  ]},
  { version: 'v2.5.1', date: '2026-09-08', items: [
    '发送留言后气泡立即显示（即使网络异常也先本地显示，稍后自动校正）'
  ]},
  { version: 'v2.5.0', date: '2026-09-08', items: [
    '留言实时读取：打开会话、发送留言立即显示，轮询加快到 20 秒',
    '右上角新增「留言」入口（日志旁），红色数字显示未读留言数',
    '顶部新增「刷新」按钮，切换账户后一键刷新课表数据'
  ]},
  { version: 'v2.4.1', date: '2026-09-08', items: [
    '「日志」弹窗新增「留言板」按钮，日历页也能直接进入留言板',
    '管理员入口路径：留言板底部「用户管理」'
  ]},
  { version: 'v2.4.0', date: '2026-09-08', items: [
    '新增 留言板：管理员可给任何用户留言，对方可回复',
    '留言板未读数角标提醒，60 秒自动刷新',
    '管理员可在「用户管理」查看所有注册账户及其课表（只读）',
    '普通用户可一键联系管理员'
  ]},
  { version: 'v2.3.2', date: '2026-09-08', items: [
    '重写使用教程和校历设置弹窗，全部使用内联样式保证 iPad 上正常显示',
    '所有菜单项事件绑定统一收进「更多」菜单，修复点击无反应问题',
    '弹窗 z-index 提到 99999，确保在最顶层显示'
  ]},
  { version: 'v2.3.1', date: '2026-09-08', items: [
    '工具栏重新设计：次要功能收进「更多」折叠菜单',
    '所有按钮改为图标 + 文字，不再使用纯抽象图标',
    '修复课表选择和使用教程在 iPad 上点击无反应的问题'
  ]},
  { version: 'v2.3.0', date: '2026-09-08', items: [
    '新增「使用教程」按钮，10 个章节覆盖全部功能',
    '支持导入上海大学课表及上海大学校历（节假日/学期/考试期）',
    '校历设置弹窗新增节假日增删功能'
  ]},
  { version: 'v2.2.2', date: '2026-09-08', items: [
    '新用户首次登录弹窗选择：空白校历 或 CUHK 默认校历'
  ]},
  { version: 'v2.2.1', date: '2026-09-08', items: [
    '新注册账户初始化空白校历（不再预置默认节假日）',
    '校历设置弹窗新增「加载 CUHK 默认校历」按钮',
    '修复校历设置按钮在部分设备上不可见的问题'
  ]},
  { version: 'v2.2.0', date: '2026-09-08', items: [
    '校历（节假日）移至云端，每个账户可自定义',
    '新增校历设置弹窗：添加/删除节假日，重置为默认',
    '新用户首次登录自动初始化默认校历到云端'
  ]},
  { version: 'v2.1.1', date: '2026-09-08', items: [
    '新注册账户打开即空白课表，不再预置 CSC/ECO 默认数据',
    '清理测试账户数据，仅保留主人账户'
  ]},
  { version: 'v2.1.0', date: '2026-09-08', items: [
    '一个账户可创建多个课表日历，下拉切换、新建、重命名、删除',
    '课表工具栏新增显眼的 退出登录按钮',
    '每个课表独立云端保存（saved_at 列）'
  ]},
  { version: 'v2.0.0', date: '2026-09-08', items: [
    '全新账户系统：登录 / 注册，课表云端保存，跨设备同步',
    '同一账户在任意设备登录（每次打开需输密码解锁）',
    '其他人可注册自己的账户，数据相互隔离，未登录不可见'
  ]},
  { version: 'v1.6.0', date: '2026-09-08', items: [
    '新增应用密码锁：首次打开设置密码，重新打开需解锁'
  ]},
  { version: 'v1.5.1', date: '2026-09-08', items: [
    '手机端课表界面新增「云同步」一键按钮'
  ]},
  { version: 'v1.5.0', date: '2026-09-08', items: [
    '手机端课件支持跨设备云同步（GitHub 仓库存储，其他设备自动下载）'
  ]},
  { version: 'v1.4.2', date: '2026-09-08', items: [
    '课件按课程 section 共享关联（同一门课所有时间段共享，不同 section 不混淆）',
    '美化「检查更新」按钮'
  ]},
  { version: 'v1.4.1', date: '2026-09-08', items: [
    'iPad / 平板打开本页面自动进入手机版，可正常使用课件功能',
    '更新日志弹窗新增「检查更新」按钮，发现新版本自动清缓存并更新',
    '拖动换课改为长按约 0.3 秒触发，普通滑动不再误触'
  ]},
  { version: 'v1.4.0', date: '2026-09-08', items: [
    '手机端课程支持关联本地课件文件（PDF / PPT / DOC / 图片等）',
    '文件保存在浏览器本地存储空间，退课时同步清理'
  ]},
  { version: 'v1.3.2', date: '2026-09-08', items: [
    '加课表单星期改为多选 chips，一次添加一周多天的课程'
  ]},
  { version: 'v1.3.1', date: '2026-09-08', items: [
    '新增拖拽撤销按钮（可连续撤销多次）',
    '电脑端日历视图不再显示课程标签，只显示考试和事件'
  ]},
  { version: 'v1.3.0', date: '2026-09-08', items: [
    '退课改为勾选列表，可选择退掉某几节课',
    '加课改为填写表单（课名/星期/时间/地点/类型/教师），填完即同步到日历和课表',
    '修复拖拽到空白时间点无法放下的 bug，现在可自由拖到任意空位完成可视化编辑',
    '点击课程卡片弹出完整信息（名称/类型/时间/地点/教师），解决短课程显示不全的问题'
  ]},
  { version: 'v1.2.0', date: '2026-09-08', items: [
    '新增课表课程拖拽换位：按住课程块拖到目标格即可移动；拖到已有课程的格子上则互换时间',
    '新增一键退课 / 一键加课，日历与课表同步更新',
    '日历视图新增课程显示（绿色标签，补课日自动按补课星期显示）',
    '新增"更新日志"查看入口'
  ]},
  { version: 'v1.1.1', date: '2026-09-07', items: [
    '修复应用图标与开屏校徽显示异常（图片损坏）',
    '升级离线缓存，强制刷新旧资源'
  ]},
  { version: 'v1.1.0', date: '2026-09-07', items: [
    '修正课程数据（ENG 1001-L15、MAT 1001-L05、MAT 1001-T20）',
    '优化手机端界面，修复周次标签与日期重叠',
    '新增应用内版本检查与更新提示'
  ]},
  { version: 'v1.0.0', date: '2026-09-07', items: [
    '首个版本：月历 + 周课表 + 浏览器提醒 + PWA 离线缓存'
  ]}
];

const TODAY = new Date();
TODAY.setHours(0,0,0,0);
const TODAY_KEY = dateKey(TODAY);

// 默认事件（具体日期的一次性事件）
const DEFAULT_EVENTS = [
  { id: 'default-csc-exam', title: 'CSC考试', date: '2026-10-23', start: '18:30', end: '20:30', type: 'exam', location: '', remind: 30 }
];

// 默认课程（按星期重复，无具体日期）
const CSC_URL = 'https://tongxin.me/CSC1001-2026fall/';
const DEFAULT_COURSES = [
  { id:'csc-l02', name:'CSC 1001-L02', weekday:1, start:'10:30', end:'11:50', location:'Teaching B Bldg 103', type:'Lecture', instructor:'T. LI', crn:'3318', url:CSC_URL },
  { id:'csc-l02b', name:'CSC 1001-L02', weekday:3, start:'10:30', end:'11:50', location:'Teaching B Bldg 103', type:'Lecture', instructor:'T. LI', crn:'3318', url:CSC_URL },
  { id:'csc-t04', name:'CSC 1001-T04', weekday:2, start:'18:00', end:'18:50', location:'Teaching Complex C504', type:'Tutorial', instructor:'一. 张', crn:'3325', url:CSC_URL },
  { id:'eco-l02', name:'ECO 2011-L02', weekday:1, start:'13:30', end:'14:50', location:'Teaching Complex C402', type:'Lecture', instructor:'B. CHUNG', crn:'2751', url:'' },
  { id:'eco-l02b', name:'ECO 2011-L02', weekday:3, start:'13:30', end:'14:50', location:'Teaching Complex C402', type:'Lecture', instructor:'B. CHUNG', crn:'2751', url:'' },
  { id:'eco-t01', name:'ECO 2011-T01', weekday:1, start:'18:00', end:'18:50', location:'Teaching A Bldg 107', type:'Tutorial', instructor:'W. LIANG', crn:'2761', url:'' },
  { id:'eng-l15', name:'ENG 1001-L15', weekday:2, start:'13:30', end:'14:50', location:'Teaching D Bldg 109', type:'Lecture', instructor:'Q. WANG', crn:'2850', url:'' },
  { id:'eng-l15b', name:'ENG 1001-L15', weekday:4, start:'13:30', end:'14:50', location:'Teaching D Bldg 109', type:'Lecture', instructor:'Q. WANG', crn:'2850', url:'' },
  { id:'mat-l05', name:'MAT 1001-L05', weekday:2, start:'10:30', end:'12:20', location:'Teaching Complex C301', type:'Lecture', instructor:'K. FANG', crn:'3035', url:'' },
  { id:'mat-l05b', name:'MAT 1001-L05', weekday:4, start:'10:30', end:'12:20', location:'Teaching Complex C301', type:'Lecture', instructor:'K. FANG', crn:'3035', url:'' },
  { id:'mat-t20', name:'MAT 1001-T20', weekday:5, start:'19:30', end:'20:50', location:'Teaching A Bldg 301', type:'Tutorial', instructor:'员工', crn:'3060', url:'' },
  { id:'cec-l08', name:'CEC 1000-L08', weekday:5, start:'14:30', end:'17:20', location:'Teaching Complex C203', type:'Lecture', instructor:'J. YANG', crn:'3783', url:'' },
  { id:'chi-l19', name:'CHI 1000-L19', weekday:1, start:'15:30', end:'16:50', location:'Teaching B Bldg 304', type:'Lecture', instructor:'W. WONG', crn:'2825', url:'' },
  { id:'chi-l19b', name:'CHI 1000-L19', weekday:3, start:'15:30', end:'16:50', location:'Teaching B Bldg 304', type:'Lecture', instructor:'W. WONG', crn:'2825', url:'' },
  { id:'dai-l05', name:'DAI 1000-L05', weekday:3, start:'08:30', end:'09:20', location:'Teaching C Bldg 106', type:'Lecture', instructor:'R. LIAO', crn:'4257', url:'' },
  { id:'ped-l01', name:'PED 1109-L01', weekday:2, start:'08:30', end:'10:20', location:'Track Field', type:'Lecture', instructor:'Y. ZHANG', crn:'4290', url:'' }
];

/* ================================================================
   CUHK 2026-27 校历数据
================================================================ */
// 教学学期
let SEMESTERS = [
  { name: '第一学期', start: '2026-09-07', end: '2026-12-18' },
  { name: '独立探索期', start: '2026-12-28', end: '2027-01-10', type: 'independent' },
  { name: '第二学期', start: '2027-01-11', end: '2027-05-14' },
  { name: '暑期课程', start: '2027-05-31', end: '2027-07-16' }
];

// 考试期
let EXAM_PERIODS = [
  { name: '第一学期考试', start: '2026-12-20', end: '2026-12-27' },
  { name: '第二学期考试', start: '2027-05-15', end: '2027-05-22' },
  { name: '暑期课程考试', start: '2027-07-19', end: '2027-07-21' }
];

// 节假日（公众假期 + 农历新年）
let HOLIDAYS = [
  { start: '2026-09-25', end: '2026-09-27', name: '中秋节' },
  { start: '2026-10-01', end: '2026-10-07', name: '国庆节' },
  { start: '2027-01-25', end: '2027-02-14', name: '农历新年' },
  { start: '2027-04-05', end: '2027-04-05', name: '清明节' },
  { start: '2027-05-01', end: '2027-05-01', name: '劳动节' },
  { start: '2027-06-09', end: '2027-06-09', name: '端午节' }
];

// 补课日（这天按星期五的课表上课）
let MAKEUP_DAYS = [
  { date: '2026-09-20', weekdayAs: 5, name: '补课(周五)' }
];

// 默认校历（用于新用户初始化和重置）
const DEFAULT_CALENDAR = {
  semesters: JSON.parse(JSON.stringify(SEMESTERS)),
  examPeriods: JSON.parse(JSON.stringify(EXAM_PERIODS)),
  holidays: JSON.parse(JSON.stringify(HOLIDAYS)),
  makeupDays: JSON.parse(JSON.stringify(MAKEUP_DAYS))
};

/* ================================================================
   校历辅助函数
================================================================ */
function useTimetableData(data) {
  const adopted = Model.adoptTimetable(data);
  events = adopted.events;
  courses = adopted.courses;
}
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      // 新设备/新用户：保持空白，不再预置默认课表（v2.1.1）
      events = [];
      courses = [];
      saveData();
    } else {
      useTimetableData(JSON.parse(raw));
    }
  } catch (e) {
    events = [];
    courses = [];
  }
}
function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ events, courses }));
  pruneOrphanFiles();
  if (sb && currentUser) scheduleCloudPush();   // 已登录 → 防抖推送到云端
}

/* ================================================================
   新增/编辑 弹窗
================================================================ */
function openModal(event, course) {
  document.getElementById('modalOverlay').classList.add('active');
  updateReminderStatus();
  const notesEl = document.getElementById('eventNotes');
  const allDayEl = document.getElementById('eventAllDay');

  if (course) {
    const view = Model.presentCourse(course);
    editingId = course.id;
    editingKind = 'course';
    document.getElementById('modalTitle').textContent = '编辑课程';
    document.getElementById('eventTitle').value = view.name;
    document.getElementById('eventWeekday').value = view.weekday === 7 ? 0 : view.weekday;
    document.getElementById('eventDate').value = '';
    document.getElementById('eventStart').value = view.start;
    document.getElementById('eventEnd').value = view.end;
    document.getElementById('eventLocation').value = view.location;
    document.getElementById('eventUrl').value = view.url;
    document.getElementById('eventType').value = 'course';
    document.getElementById('eventRemind').value = '0';
    notesEl.value = view.notes;
    allDayEl.checked = false;
  } else if (event) {
    const view = Model.presentEvent(event);
    editingId = event.id;
    editingKind = 'event';
    document.getElementById('modalTitle').textContent = '编辑' + Model.typeLabel(view.type);
    document.getElementById('eventTitle').value = view.title;
    document.getElementById('eventWeekday').value = selectedDate ? selectedDate.getDay() : 1;
    document.getElementById('eventDate').value = view.date;
    document.getElementById('eventStart').value = view.allDay ? '09:00' : view.start;
    document.getElementById('eventEnd').value = view.allDay ? '10:00' : view.end;
    document.getElementById('eventLocation').value = view.location;
    document.getElementById('eventUrl').value = view.url;
    document.getElementById('eventType').value = view.type;
    document.getElementById('eventRemind').value = String(view.remind || 0);
    notesEl.value = view.notes;
    allDayEl.checked = view.allDay;
  } else {
    editingId = null;
    editingKind = null;
    document.getElementById('modalTitle').textContent = '新增';
    document.getElementById('eventTitle').value = '';
    document.getElementById('eventWeekday').value = selectedDate ? selectedDate.getDay() : 1;
    document.getElementById('eventDate').value = selectedDate ? dateKey(selectedDate) : TODAY_KEY;
    document.getElementById('eventStart').value = '09:00';
    document.getElementById('eventEnd').value = '10:00';
    document.getElementById('eventLocation').value = '';
    document.getElementById('eventUrl').value = '';
    document.getElementById('eventType').value = 'event';
    document.getElementById('eventRemind').value = '30';
    notesEl.value = '';
    allDayEl.checked = false;
  }
  updateModalFields();
}

function updateModalFields() {
  const type = document.getElementById('eventType').value;
  const weekdayGroup = document.getElementById('weekdayGroup');
  const dateGroup = document.getElementById('dateGroup');
  const remindGroup = document.getElementById('remindGroup');
  const urlGroup = document.getElementById('urlGroup');
  const allDayGroup = document.getElementById('allDayGroup');
  const timeRow = document.getElementById('timeRow');
  const allDay = document.getElementById('eventAllDay').checked;

  if (type === 'course') {
    weekdayGroup.style.display = '';
    dateGroup.style.display = 'none';
    remindGroup.style.display = 'none';
    urlGroup.style.display = '';
    allDayGroup.style.display = 'none';
    timeRow.style.display = '';
  } else {
    weekdayGroup.style.display = 'none';
    dateGroup.style.display = '';
    remindGroup.style.display = '';
    urlGroup.style.display = '';
    allDayGroup.style.display = '';
    timeRow.style.display = allDay ? 'none' : '';
  }
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
}

/* ================================================================
   课表拖拽换位（桌面鼠标 + 手机触摸统一用 Pointer Events）
   - 拖到空格：移动课程到那个星期/时间（保持时长，自动对齐半小时）
   - 拖到已有课程的格子：两节课互换星期与时间
================================================================ */
function minutesToStr(m) { return `${pad(Math.floor(m/60))}:${pad(m%60)}`; }

function dropTargetFromPoint(x, y) {
  if (!ttLayout) return null;
  const L = ttLayout;
  const rect = L.grid.getBoundingClientRect();
  if (x < rect.left || x > rect.right || y < rect.top + L.headerTop || y > rect.bottom) return null;
  let col = -1;
  for (let i = 0; i < L.colRects.length; i++) {
    if (x >= rect.left + L.colRects[i].left && x <= rect.left + L.colRects[i].right) { col = i; break; }
  }
  if (col < 0) return null;
  const relY = y - rect.top - L.headerTop;
  let slot = Math.floor(relY / L.rowH);
  slot = Math.max(0, Math.min(L.rowCount - 1, slot));
  return { col, weekday: col === 6 ? 7 : col + 1, slot };
}

function startCourseDrag(ev, course, block) {
  if (ev.button !== undefined && ev.button !== 0) return;
  if (!ttLayout) return;
  const startX = ev.clientX, startY = ev.clientY;
  let dragging = false, hint = null, lastTarget = null;
  // 触摸需长按 280ms 才启动拖拽，防止正常滑动误触；鼠标保持即时拖拽
  const isTouch = ev.pointerType === 'touch';
  const HOLD_MS = 280, MOVE_TOL = 12;
  let activated = !isTouch;
  let holdTimer = null;
  // 拖拽前快照所有课程的 weekday/start/end（用于撤销）
  const snapshot = courses.map(c => ({ id: c.id, weekday: c.weekday, start: c.start, end: c.end }));

  const clearHighlight = () => {
    document.querySelectorAll('.tt-drop-target').forEach(el => el.classList.remove('tt-drop-target'));
  };
  const setHint = (text, x, y) => {
    if (!hint) {
      hint = document.createElement('div');
      hint.className = 'tt-drag-hint';
      document.body.appendChild(hint);
    }
    hint.textContent = text;
    hint.style.left = x + 'px';
    hint.style.top = y + 'px';
  };
  const removeHint = () => { if (hint) { hint.remove(); hint = null; } };

  const beginDrag = () => {
    dragging = true;
    block.classList.add('dragging');
    if (isTouch && navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  };

  const cleanupListeners = () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerup', onUp);
    document.removeEventListener('pointercancel', onCancel);
    if (isTouch) document.removeEventListener('touchmove', onTouchMove);
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
  };

  const onMove = (e) => {
    if (!dragging) {
      if (!activated) return;
      if (Math.abs(e.clientX - startX) < 8 && Math.abs(e.clientY - startY) < 8) return;
      beginDrag();
    }
    e.preventDefault();
    block.style.transform = `translate(${e.clientX - startX}px, ${e.clientY - startY}px)`;
    const t = dropTargetFromPoint(e.clientX, e.clientY);
    clearHighlight();
    if (!t) { setHint('松开取消', e.clientX, e.clientY); lastTarget = null; return; }
    const L = ttLayout;
    const dur = timeToMinutes(course.end) - timeToMinutes(course.start);
    let newStart = L.startMin + t.slot * L.slotMin;
    let newEnd = newStart + dur;
    if (newEnd > L.endMin) { newEnd = L.endMin; newStart = newEnd - dur; }
    if (newStart < L.startMin) { setHint('距离太远放不下', e.clientX, e.clientY); lastTarget = null; return; }
    const occupant = courses.find(c => c.id !== course.id &&
      (c.weekday === 7 ? 7 : c.weekday) === t.weekday &&
      timeToMinutes(c.start) < newEnd && timeToMinutes(c.end) > newStart);
    if (occupant) {
      document.querySelectorAll('.tt-course').forEach(b => {
        if (b._course && b._course.id === occupant.id) b.classList.add('tt-drop-target');
      });
      setHint(`与 ${occupant.name} 交换`, e.clientX, e.clientY);
    } else {
      setHint(`移到 周${WEEKDAY_COLS[t.col]} ${minutesToStr(newStart)}`, e.clientX, e.clientY);
    }
    lastTarget = { col: t.col, weekday: t.weekday, slot: t.slot, newStart, newEnd, occupant };
  };

  // 触摸：长按激活前的滑动 = 正常滚动/滑动，取消拖拽意图
  const onTouchMove = (e) => {
    if (!dragging) {
      const t = e.touches && e.touches[0];
      if (t && (Math.abs(t.clientX - startX) > MOVE_TOL || Math.abs(t.clientY - startY) > MOVE_TOL)) {
        activated = false;
        justDraggedAt = Date.now();   // 滑动后抑制误触 click（不弹课程菜单）
        cleanupListeners();
      }
      return;                          // 不 preventDefault → 页面正常滚动
    }
    e.preventDefault();                // 拖拽中 → 阻止页面滚动
  };

  const finish = (e, cancelled) => {
    cleanupListeners();
    block.classList.remove('dragging');
    block.style.transform = '';
    clearHighlight();
    removeHint();
    if (!dragging) return;
    justDraggedAt = Date.now();
    let applied = false;
    // 以最后一次 move 计算的目标为准（避免 pointerup 像素偏差导致放置失效）
    if (!cancelled && lastTarget) {
      const oldWk = course.weekday, oldStart = course.start, oldEnd = course.end;
      const changed = lastTarget.weekday !== oldWk || minutesToStr(lastTarget.newStart) !== oldStart;
      if (changed) {
        if (lastTarget.occupant) {
          const occ = courses.find(c => c.id === lastTarget.occupant.id);
          if (occ) {
            occ.weekday = oldWk; occ.start = oldStart; occ.end = oldEnd;
            course.weekday = lastTarget.weekday;
            course.start = minutesToStr(lastTarget.newStart);
            course.end = minutesToStr(lastTarget.newEnd);
            showToast(`已交换 ${course.name} 与 ${occ.name}`);
            applied = true;
          }
        } else {
          course.weekday = lastTarget.weekday;
          course.start = minutesToStr(lastTarget.newStart);
          course.end = minutesToStr(lastTarget.newEnd);
          showToast(`已移动 ${course.name} → 周${WEEKDAY_COLS[lastTarget.col]} ${course.start}`);
          applied = true;
        }
      }
    }
    if (applied) {
      undoStack.push(snapshot);
      updateUndoBtn();
      saveData();
      renderCalendar(); renderEventsList(); renderSchedule();
    }
  };
  const onUp = (e) => finish(e, false);
  const onCancel = (e) => finish(null, true);
  document.addEventListener('pointermove', onMove, { passive: false });
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', onCancel);
  if (isTouch) {
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    holdTimer = setTimeout(() => {
      holdTimer = null;
      activated = true;
      beginDrag();
    }, HOLD_MS);
  }
}

function updateUndoBtn() {
  const btn = document.getElementById('undoBtn');
  if (!btn) return;
  if (undoStack.length > 0) {
    btn.style.display = '';
    setIconLabel(btn, 'undo', `撤销 (${undoStack.length})`);
  } else {
    btn.style.display = 'none';
  }
}

function undoLastDrag() {
  if (undoStack.length === 0) { showToast('没有可撤销的操作'); return; }
  const snapshot = undoStack.pop();
  snapshot.forEach(s => {
    const c = courses.find(cc => cc.id === s.id);
    if (c) { c.weekday = s.weekday; c.start = s.start; c.end = s.end; }
  });
  saveData();
  updateUndoBtn();
  renderCalendar(); renderEventsList(); renderSchedule();
  showToast('已撤销上次拖拽');
}

function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'app-toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 300);
  }, 2200);
}

function saveItem() {
  const title = document.getElementById('eventTitle').value.trim();
  const type = document.getElementById('eventType').value;
  const location = document.getElementById('eventLocation').value.trim();
  const url = document.getElementById('eventUrl').value.trim();
  const notes = document.getElementById('eventNotes').value;

  if (type === 'course') {
    const weekday = parseInt(document.getElementById('eventWeekday').value, 10);
    const normalizedWk = weekday === 0 ? 7 : weekday;
    const built = Model.buildCoursePatch({
      name: title,
      weekday: normalizedWk,
      start: document.getElementById('eventStart').value,
      end: document.getElementById('eventEnd').value,
      location, url, notes
    });
    if (!built.ok) { showToast(built.error); return; }
    if (editingKind === 'course' && editingId) {
      const idx = courses.findIndex(c => c.id === editingId);
      if (idx > -1) courses[idx] = { ...courses[idx], ...built.patch };
    } else {
      courses.push({ id: uuid(), type: 'Lecture', instructor: '', crn: '', ...built.patch });
    }
    if (selectedDate) scheduleWeekOffset = 0;
  } else {
    const date = document.getElementById('eventDate').value;
    const built = Model.buildEventRecord({
      title, type, date,
      allDay: document.getElementById('eventAllDay').checked,
      start: document.getElementById('eventStart').value,
      end: document.getElementById('eventEnd').value,
      location,
      remind: parseInt(document.getElementById('eventRemind').value, 10) || 0,
      url, notes
    });
    if (!built.ok) { showToast(built.error); return; }
    if (editingKind === 'event' && editingId) {
      const idx = events.findIndex(e => e.id === editingId);
      if (idx > -1) events[idx] = { ...events[idx], ...built.record };
    } else {
      events.push({ id: uuid(), ...built.record });
    }
    selectedDate = new Date(date + 'T00:00:00');
    currentView = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  }

  saveData();
  renderCalendar();
  renderEventsList();
  renderSchedule();
  closeModal();
}

/* ================================================================
   课件文件（IndexedDB 本地 + Supabase Storage 云端，v2.10.0）
   - 本地：IndexedDB 存文件二进制，按课程 section 关联
   - 云端：存储桶 courseware（私有，RLS 按用户隔离），路径 {user_id}/{file_id}
   - 添加即上传；登录后自动拉取本机缺失文件
================================================================ */
const FILE_DB = 'calendar_files_v1';
const FILE_STORE = 'files';
function openFileDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(FILE_DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(FILE_STORE, { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function fileDb(mode, fn) {
  const db = await openFileDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(FILE_STORE, mode);
    const req = fn(tx.objectStore(FILE_STORE));
    tx.oncomplete = () => { db.close(); resolve(req && req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
const dbAddFiles = (records) => fileDb('readwrite', st => { records.forEach(r => st.put(r)); });
const dbGetAllFiles = () => fileDb('readonly', st => st.getAll());
const dbDeleteFile = (id) => fileDb('readwrite', st => st.delete(id));

// 课件按"课程 section"关联：同一 section 的所有时间段共享课件
function courseKey(c) {
  return ((c && c.name) || '').toUpperCase().replace(/[\s\-_（）()]/g, '');
}
function fileRecordKey(f) {
  if (f.fileKey) return f.fileKey;
  const c = courses.find(x => x.id === f.courseId);
  return c ? courseKey(c) : '';
}

const CW_BUCKET = 'courseware';
async function cwList() {
  const { data, error } = await sb.from('courseware_files')
    .select('*').eq('user_id', currentUser.id).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data || [];
}
async function cwUploadOne(rec) {
  const path = currentUser.id + '/' + rec.id;
  const { error: upErr } = await sb.storage.from(CW_BUCKET).upload(path, rec.blob, {
    contentType: rec.type || 'application/octet-stream',
    upsert: true, cacheControl: '3600'
  });
  if (upErr) throw new Error(upErr.message);
  const { error: dbErr } = await sb.from('courseware_files').insert({
    id: rec.id, user_id: currentUser.id, course_key: rec.fileKey || '',
    name: rec.name, type: rec.type || '', size: rec.size,
    created_at: new Date(rec.addedAt).toISOString()
  });
  if (dbErr) throw new Error(dbErr.message);
}
async function cwDeleteOne(id) {
  try { await sb.storage.from(CW_BUCKET).remove([currentUser.id + '/' + id]); } catch (e) {}
  await sb.from('courseware_files').delete().eq('id', id).eq('user_id', currentUser.id);
}
async function cwDownloadOne(meta) {
  const { data, error } = await sb.storage.from(CW_BUCKET).download(currentUser.id + '/' + meta.id);
  if (error) throw new Error(error.message);
  return data;
}

let attachCountsDirty = true;
async function syncCoursewareFromCloud() {
  if (!sb || !currentUser) return { downloaded: 0, total: 0 };
  const rows = await cwList();
  const local = await dbGetAllFiles();
  const have = new Set(local.map(f => f.id));
  const missing = rows.filter(r => !have.has(r.id));
  let ok = 0;
  for (const m of missing) {
    try {
      const blob = await cwDownloadOne(m);
      await dbAddFiles([{
        id: m.id, courseId: '', fileKey: m.course_key || '',
        name: m.name, type: m.type || '', size: m.size || blob.size,
        blob, addedAt: m.created_at ? new Date(m.created_at).getTime() : Date.now(), cloud: true
      }]);
      ok++;
    } catch (e) { /* 单个失败跳过 */ }
  }
  if (ok) {
    attachCountsDirty = true;
    renderSchedule();
    if (fileSheetCourse) await renderFileList();
  }
  return { downloaded: ok, total: rows.length };
}

async function cloudSyncAll() {
  if (!sb || !currentUser) { showToast('请先登录账户后再云同步课件'); return; }
  try {
    const r = await syncCoursewareFromCloud();
    if (r.downloaded) showToast(`云同步完成：下载 ${r.downloaded} 个课件`);
    else if (r.total) showToast('课件已是最新');
    else showToast('云端暂无课件，在课程菜单「课件文件」中添加');
  } catch (e) {
    showToast('同步失败：' + (e.message || '请检查网络'));
  }
}

function renderCloudBar() {
  const bar = document.getElementById('cloudBar');
  if (!bar) return;
  if (sb && currentUser) {
    bar.innerHTML = `<div class="cloud-info on"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-cloud"></use></svg> 已登录账户 <b>${escapeHtml(currentUser.email)}</b> · 添加的课件自动上传云端，其他设备登录同一账户自动同步</div>
      <div class="cloud-btns"><button class="cloud-btn" data-act="sync"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-download"></use></svg> 立即同步云端课件</button></div>`;
  } else {
    bar.innerHTML = `<div class="cloud-info"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-cloud"></use></svg> 未登录：课件仅保存在本机；登录账户后可跨设备自动同步</div>`;
  }
  bar.querySelectorAll('.cloud-btn').forEach(b => b.addEventListener('click', (ev) => {
    ev.stopPropagation();
    cloudSyncAll();
  }));
}

// 删除课程后清理本机孤儿附件（云端下载的保留）
async function pruneOrphanFiles() {
  try {
    const keys = new Set(courses.map(courseKey));
    const files = await dbGetAllFiles();
    const dead = files.filter(f => !f.cloud && !keys.has(fileRecordKey(f)));
    for (const f of dead) await dbDeleteFile(f.id);
    if (dead.length) attachCountsDirty = true;
  } catch (e) { /* IndexedDB 不可用时忽略 */ }
}

function formatSize(n) {
  if (n >= 1024 * 1024) return (n / 1024 / 1024).toFixed(1) + ' MB';
  if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
  return n + ' B';
}
function fileIconMeta(name, type) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (ext === 'pdf') return { label: 'PDF', color: '#e74c3c' };
  if (['ppt', 'pptx'].includes(ext)) return { label: 'PPT', color: '#e67e22' };
  if (['doc', 'docx', 'txt', 'md'].includes(ext)) return { label: 'DOC', color: '#2980b9' };
  if (['xls', 'xlsx', 'csv'].includes(ext)) return { label: 'XLS', color: '#27ae60' };
  if (['zip', 'rar', '7z'].includes(ext)) return { label: 'ZIP', color: '#8e44ad' };
  if (type.startsWith('image/')) return { label: 'IMG', color: '#16a085' };
  if (type.startsWith('audio/')) return { label: 'AUD', color: '#d35400' };
  if (type.startsWith('video/')) return { label: 'VID', color: '#c0392b' };
  return { label: 'FILE', color: '#7f8c8d' };
}

let fileSheetCourse = null;
async function openFileSheet(course) {
  fileSheetCourse = course;
  document.getElementById('fileSheetTitle').textContent = '课件 · ' + course.name;
  document.getElementById('fileOverlay').classList.add('active');
  await renderFileList();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

async function renderFileList() {
  const listEl = document.getElementById('fileList');
  const infoEl = document.getElementById('storageInfo');
  const files = await dbGetAllFiles();
  const key = courseKey(fileSheetCourse);
  const mine = files.filter(f => fileRecordKey(f) === key).sort((a, b) => b.addedAt - a.addedAt);

  if (mine.length === 0) {
    listEl.innerHTML = `<div class="file-empty">还没有课件文件<br>点击下方按钮选择（PDF / PPT / DOC / 图片等）</div>`;
  } else {
    listEl.innerHTML = mine.map(f => {
      const m = fileIconMeta(f.name, f.type);
      return `
      <div class="file-item" data-fid="${f.id}">
        <div class="file-icon" style="background:${m.color}">${m.label}</div>
        <div class="file-info">
          <div class="file-name">${escapeHtml(f.name)}</div>
          <div class="file-meta">${formatSize(f.size)} · ${new Date(f.addedAt).toLocaleDateString('zh-CN')}</div>
        </div>
        <button class="file-del" data-del="${f.id}" aria-label="删除"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-close"></use></svg></button>
      </div>`;
    }).join('');
    listEl.querySelectorAll('.file-item').forEach(el => {
      el.addEventListener('click', (ev) => {
        if (ev.target.closest('.file-del')) return;
        const rec = mine.find(x => x.id === el.dataset.fid);
        if (rec) openFileBlob(rec);
      });
    });
    listEl.querySelectorAll('.file-del').forEach(btn => {
      btn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (!confirm('删除该课件文件？（云端与所有设备都会删除）')) return;
        const fid = btn.dataset.del;
        await dbDeleteFile(fid);
        if (sb && currentUser) {
          try { await cwDeleteOne(fid); } catch (e) { showToast('云端删除失败：' + e.message); }
        }
        attachCountsDirty = true;
        renderSchedule();
        await renderFileList();
      });
    });
  }

  if (navigator.storage && navigator.storage.estimate) {
    const est = await navigator.storage.estimate();
    infoEl.textContent = `本应用已用 ${formatSize(est.usage || 0)} · 剩余约 ${formatSize((est.quota || 0) - (est.usage || 0))}`;
  } else {
    infoEl.textContent = '';
  }
  renderCloudBar();
}

function openFileBlob(rec) {
  const url = URL.createObjectURL(rec.blob);
  window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

const filePickInput = document.getElementById('filePickInput');
document.getElementById('fileAddBtn').addEventListener('click', () => filePickInput.click());
filePickInput.addEventListener('change', async () => {
  const files = [...filePickInput.files];
  filePickInput.value = '';
  if (!files.length || !fileSheetCourse) return;
  const records = [];
  for (const f of files) {
    if (f.size > 50 * 1024 * 1024) { alert(`"${f.name}" 超过 50MB，已跳过`); continue; }
    records.push({
      id: uuid(), courseId: fileSheetCourse.id,
      fileKey: courseKey(fileSheetCourse),
      name: f.name, type: f.type || '', size: f.size,
      blob: f, addedAt: Date.now()
    });
  }
  if (!records.length) return;
  await dbAddFiles(records);
  attachCountsDirty = true;
  renderSchedule();
  await renderFileList();
  if (sb && currentUser) {
    let ok = 0, fail = 0;
    for (const rec of records) {
      try { await cwUploadOne(rec); ok++; } catch (e) { fail++; }
    }
    if (ok) showToast(`${ok} 个课件已上传云端，其他设备登录后可同步`);
    if (fail) showToast('部分课件上传失败（可能超过 50MB 或网络异常）');
  } else {
    showToast('课件已保存在本机（登录账户后可云端同步）');
  }
});
document.getElementById('fileCloseBtn').addEventListener('click', () => {
  document.getElementById('fileOverlay').classList.remove('active');
  fileSheetCourse = null;
});
document.getElementById('fileOverlay').addEventListener('click', (ev) => {
  if (ev.target === ev.currentTarget) {
    ev.currentTarget.classList.remove('active');
    fileSheetCourse = null;
  }
});

async function decorateAttachmentBadges() {
  document.querySelectorAll('.tt-course .cc-file-badge').forEach(el => el.remove());
  if (attachCountsDirty) {
    try {
      const files = await dbGetAllFiles();
      window._attachCounts = files.reduce((m, f) => {
        const k = fileRecordKey(f);
        if (k) m[k] = (m[k] || 0) + 1;
        return m;
      }, {});
      attachCountsDirty = false;
    } catch (e) { window._attachCounts = {}; }
  }
  const counts = window._attachCounts || {};
  document.querySelectorAll('.tt-course').forEach(el => {
    const c = el._course;
    const n = c ? (counts[courseKey(c)] || 0) : 0;
    if (n > 0) {
      const b = document.createElement('span');
      b.className = 'cc-file-badge';
      setIconLabel(b, 'attach', String(n));
      el.appendChild(b);
    }
  });
}

/* ================================================================
   弹出菜单（课表块点击）
================================================================ */
function hidePopup() {
  document.getElementById('popupMenu').style.display = 'none';
}

function showPopupCourseMenu(clickEvent, course) {
  if (Date.now() - justDraggedAt < 350) return; // 拖拽结束后忽略误触 click
  clickEvent.stopPropagation();
  const menu = document.getElementById('popupMenu');
  const hasUrl = !!(course.url && course.url.trim());
  const weekdayName = ['日','一','二','三','四','五','六'][course.weekday === 7 ? 0 : course.weekday];
  const view = Model.presentCourse(course);
  const urlLink = hasUrl
    ? `<div class="pm-item" data-act="openurl">${uiIcon('link')} 打开课件链接</div>`
    : `<div class="pm-item" data-act="addurl">${uiIcon('plus')} 添加课件链接</div>`;
  const fileCount = (window._attachCounts || {})[courseKey(course)] || 0;

  menu.innerHTML = `
    <div class="pm-title">${escapeHtml(view.name)}</div>
    <div class="pm-meta">
      <div>${escapeHtml(view.type || 'Lecture')} · 周${weekdayName} ${escapeHtml(view.start)} – ${escapeHtml(view.end)}</div>
      ${view.location ? `<div>${escapeHtml(view.location)}</div>` : ''}
      ${view.instructor ? `<div>${escapeHtml(view.instructor)}</div>` : ''}
      ${view.crn ? `<div>CRN ${escapeHtml(view.crn)}</div>` : ''}
      ${view.notes ? `<div>${escapeHtml(view.notes)}</div>` : ''}
    </div>
    <div class="pm-item" data-act="files">${uiIcon('attach')} 课件${fileCount ? `（${fileCount}）` : ''}</div>
    ${urlLink}
    <div class="pm-item" data-act="edit">${uiIcon('edit')} 编辑</div>
    <div class="pm-divider"></div>
    <div class="pm-item danger" data-act="delete">${uiIcon('trash')} 删除</div>
  `;
  menu.style.display = 'block';
  positionPopup(menu, clickEvent);

  const onItemClick = (ev) => {
    ev.stopPropagation();
    const act = ev.currentTarget.dataset.act;
    hidePopup();
    if (act === 'files') {
      openFileSheet(course);
    } else if (act === 'openurl') {
      window.open(course.url, '_blank');
    } else if (act === 'addurl') {
      openModal(null, course);
    } else if (act === 'edit') {
      openModal(null, course);
    } else if (act === 'delete') {
      if (confirm(`删除课程 "${course.name}"？（所有周都会移除）`)) {
        courses = courses.filter(c => c.id !== course.id);
        saveData();
        renderCalendar(); renderEventsList(); renderSchedule();
      }
    }
  };
  menu.querySelectorAll('.pm-item').forEach(el => el.addEventListener('click', onItemClick));
}

function showPopupEventMenu(clickEvent, event) {
  clickEvent.stopPropagation();
  const menu = document.getElementById('popupMenu');
  const view = Model.presentEvent(event);
  const hasUrl = !!(view.url && view.url.trim());

  menu.innerHTML = `
    <div class="pm-title">${escapeHtml(view.title)}</div>
    <div class="pm-meta">${Model.typeLabel(view.type)} · ${escapeHtml(Model.timeLabel(view))}${view.notes ? `<div>${escapeHtml(view.notes)}</div>` : ''}</div>
    ${hasUrl ? `<div class="pm-item" data-act="openurl">${uiIcon('link')} 打开链接</div>` : `<div class="pm-item" data-act="addurl">${uiIcon('plus')} 添加链接</div>`}
    <div class="pm-item" data-act="edit">${uiIcon('edit')} 编辑</div>
    <div class="pm-divider"></div>
    <div class="pm-item danger" data-act="delete">${uiIcon('trash')} 删除</div>
  `;
  menu.style.display = 'block';
  positionPopup(menu, clickEvent);

  const onItemClick = (ev) => {
    ev.stopPropagation();
    const act = ev.currentTarget.dataset.act;
    hidePopup();
    if (act === 'openurl') {
      window.open(event.url, '_blank');
    } else if (act === 'addurl' || act === 'edit') {
      openModal(event, null);
    } else if (act === 'delete') {
      if (confirm(`删除"${event.title}"？`)) {
        events = events.filter(e => e.id !== event.id);
        saveData();
        renderCalendar(); renderEventsList(); renderSchedule();
      }
    }
  };
  menu.querySelectorAll('.pm-item').forEach(el => el.addEventListener('click', onItemClick));
}

function positionPopup(menu, clickEvent) {
  const x = clickEvent.clientX;
  const y = clickEvent.clientY;
  const rect = menu.getBoundingClientRect();
  const maxX = window.innerWidth - rect.width - 8;
  const maxY = window.innerHeight - rect.height - 8;
  menu.style.left = Math.min(Math.max(x - rect.width/2, 8), maxX) + 'px';
  menu.style.top = Math.min(y + 4, maxY) + 'px';
}

// 点击其他区域关闭弹出菜单
document.addEventListener('click', () => hidePopup());
document.addEventListener('scroll', hidePopup, true);
window.addEventListener('resize', hidePopup);

function editEvent(id) {
  const ev = events.find(e => e.id === id);
  if (ev) openModal(ev, null);
}
function editCourse(id) {
  const c = courses.find(c => c.id === id);
  if (c) openModal(null, c);
}
function deleteEvent(id) {
  if (!confirm('确定删除该事项？')) return;
  events = events.filter(e => e.id !== id);
  saveData();
  renderCalendar(); renderEventsList(); renderSchedule();
}
function deleteCourse(id) {
  if (!confirm('确定删除该课程？（会从所有周移除）')) return;
  courses = courses.filter(c => c.id !== id);
  saveData();
  renderCalendar(); renderEventsList(); renderSchedule();
}

/* ================================================================
   提醒系统
================================================================ */
function updateReminderStatus() {
  const statusEl = document.getElementById('reminderStatus');
  if (!('Notification' in window)) {
    statusEl.textContent = '当前浏览器不支持通知';
    statusEl.className = 'reminder-status';
    return;
  }
  if (Notification.permission === 'granted') {
    statusEl.textContent = '浏览器通知已开启';
    statusEl.className = 'reminder-status enabled';
  } else if (Notification.permission !== 'denied') {
    statusEl.innerHTML = '<a href="#" id="enableNotify" style="color:var(--signal);text-decoration:none;font-weight:600;">点击开启浏览器通知</a>';
    statusEl.className = 'reminder-status';
    document.getElementById('enableNotify').onclick = (e) => {
      e.preventDefault();
      Notification.requestPermission().then(updateReminderStatus);
    };
  } else {
    statusEl.textContent = '通知已被拒绝，请到设置中允许';
    statusEl.className = 'reminder-status';
  }
}

function checkReminders() {
  const now = new Date();
  events.forEach(e => {
    const view = Model.presentEvent(e);
    if (!view.remind) return;
    const eventTime = Model.reminderDate(view);
    if (!eventTime) return;
    const remindAt = new Date(eventTime.getTime() - view.remind * 60000);
    const diff = (remindAt - now) / 1000;
    if (diff > -30 && diff < 30) {
      const key = `reminded_${e.id}_${view.date}_${view.allDay ? 'all' : view.start}`;
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
      if ('Notification' in window && Notification.permission === 'granted') {
        const extra = [view.location, view.notes].filter(Boolean).join(' · ');
        new Notification('日历提醒', {
          body: `${view.title} · ${Model.timeLabel(view)}${extra ? ' · ' + extra : ''}`,
          tag: e.id
        });
      }
    }
  });
}

/* ================================================================
   导航 & 事件绑定
================================================================ */
document.querySelectorAll('.view-tab').forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll('.view-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const view = tab.dataset.view;
    document.getElementById('calendarView').classList.toggle('hidden', view !== 'calendar');
    document.getElementById('scheduleView').classList.toggle('hidden', view !== 'schedule');
    if (view === 'schedule') renderSchedule();
  };
});

document.getElementById('prevBtn').onclick = () => {
  currentView = new Date(currentView.getFullYear(), currentView.getMonth() - 1, 1);
  renderCalendar();
};
document.getElementById('nextBtn').onclick = () => {
  currentView = new Date(currentView.getFullYear(), currentView.getMonth() + 1, 1);
  renderCalendar();
};
document.getElementById('todayBtn').onclick = () => {
  currentView = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1);
  selectedDate = TODAY;
  scheduleWeekOffset = 0;
  renderCalendar();
  renderEventsList();
  renderSchedule();
};
document.getElementById('schPrevBtn').onclick = () => { scheduleWeekOffset--; renderSchedule(); };
document.getElementById('schNextBtn').onclick = () => { scheduleWeekOffset++; renderSchedule(); };

// 点击日历侧边栏按钮 → 跳转课表
document.getElementById('jumpScheduleBtn').onclick = () => {
  scheduleWeekOffset = 0;
  document.querySelectorAll('.view-tab').forEach(t => t.classList.remove('active'));
  document.querySelector('.view-tab[data-view="schedule"]').classList.add('active');
  document.getElementById('calendarView').classList.add('hidden');
  document.getElementById('scheduleView').classList.remove('hidden');
  renderSchedule();
};

document.getElementById('addBtn').onclick = () => openModal(null, null);
document.getElementById('cancelBtn').onclick = closeModal;
document.getElementById('modalCloseBtn').onclick = closeModal;
document.getElementById('saveBtn').onclick = saveItem;
document.getElementById('eventType').onchange = updateModalFields;
document.getElementById('eventAllDay').onchange = updateModalFields;
const cloudSyncEl = document.getElementById('cloudSyncBtn');
if (cloudSyncEl) cloudSyncEl.onclick = () => cloudSyncAll();
document.getElementById('modalOverlay').onclick = (e) => {
  if (e.target.id === 'modalOverlay') closeModal();
};

/* ================================================================
   退课（勾选列表）/ 加课（填写表单）
================================================================ */
const dropOverlay = document.getElementById('dropOverlay');
const dropList = document.getElementById('dropList');
let dropSelected = new Set();

function renderDropList() {
  dropSelected.clear();
  const wdNames = ['日','一','二','三','四','五','六'];
  if (courses.length === 0) {
    dropList.innerHTML = '<div style="padding:24px;text-align:center;color:#95a5a6;">课表为空，没有可退的课程</div>';
    return;
  }
  dropList.innerHTML = courses.map(c => {
    const wd = c.weekday === 7 ? 0 : c.weekday;
    return `<div class="drop-item" data-id="${c.id}">
      <div class="drop-checkbox">${uiIcon('check')}</div>
      <div class="drop-info">
        <div class="drop-name">${escapeHtml(c.name)} <span style="font-size:10px;color:#95a5a6;font-weight:400;">${escapeHtml(c.type || '')}</span></div>
        <div class="drop-meta">周${wdNames[wd]} ${c.start}-${c.end}${c.location ? ' · ' + escapeHtml(c.location) : ''}</div>
      </div>
    </div>`;
  }).join('');
  dropList.querySelectorAll('.drop-item').forEach(el => {
    el.onclick = () => {
      const id = el.dataset.id;
      if (dropSelected.has(id)) { dropSelected.delete(id); el.classList.remove('checked'); }
      else { dropSelected.add(id); el.classList.add('checked'); }
    };
  });
}

document.getElementById('clearCoursesBtn').onclick = () => {
  hidePopup();
  renderDropList();
  dropOverlay.classList.add('active');
};
document.getElementById('undoBtn').onclick = undoLastDrag;
document.getElementById('dropCancelBtn').onclick = () => dropOverlay.classList.remove('active');
document.getElementById('dropCloseBtn').onclick = () => dropOverlay.classList.remove('active');
dropOverlay.onclick = (e) => { if (e.target === dropOverlay) dropOverlay.classList.remove('active'); };
document.getElementById('dropConfirmBtn').onclick = () => {
  if (dropSelected.size === 0) { showToast('请至少勾选一节课'); return; }
  const count = dropSelected.size;
  courses = courses.filter(c => !dropSelected.has(c.id));
  saveData();
  renderCalendar(); renderEventsList(); renderSchedule();
  dropOverlay.classList.remove('active');
  showToast(`已退掉 ${count} 节课，日历与课表已同步`);
};

const addCourseOverlay = document.getElementById('addCourseOverlay');
const _refreshSchedBtn = document.getElementById('refreshSchedBtn');
if (_refreshSchedBtn) _refreshSchedBtn.onclick = () => forceRefreshSchedule();
document.getElementById('restoreCoursesBtn').onclick = () => {
  hidePopup();
  // 默认值
  document.getElementById('newCourseName').value = '';
  document.querySelectorAll('#newCourseWeekdays input[type=checkbox]').forEach(cb => cb.checked = false);
  document.getElementById('newCourseType').value = 'Lecture';
  document.getElementById('newCourseStart').value = '08:30';
  document.getElementById('newCourseEnd').value = '10:20';
  document.getElementById('newCourseLocation').value = '';
  document.getElementById('newCourseInstructor').value = '';
  const notesField = document.getElementById('newCourseNotes');
  if (notesField) notesField.value = '';
  addCourseOverlay.classList.add('active');
  setTimeout(() => document.getElementById('newCourseName').focus(), 100);
};
document.getElementById('addCourseCancelBtn').onclick = () => addCourseOverlay.classList.remove('active');
document.getElementById('addCourseCloseBtn').onclick = () => addCourseOverlay.classList.remove('active');
addCourseOverlay.onclick = (e) => { if (e.target === addCourseOverlay) addCourseOverlay.classList.remove('active'); };
document.getElementById('addCourseSaveBtn').onclick = () => {
  const name = document.getElementById('newCourseName').value.trim();
  const weekdays = Array.from(document.querySelectorAll('#newCourseWeekdays input[type=checkbox]:checked')).map(cb => parseInt(cb.value, 10));
  const type = document.getElementById('newCourseType').value;
  const start = document.getElementById('newCourseStart').value;
  const end = document.getElementById('newCourseEnd').value;
  const location = document.getElementById('newCourseLocation').value.trim();
  const instructor = document.getElementById('newCourseInstructor').value.trim();
  const notes = (document.getElementById('newCourseNotes').value || '').trim();
  if (weekdays.length === 0) { showToast('请至少选择一个星期'); return; }
  const built = Model.buildCoursePatch({ name, weekday: weekdays[0], start, end, location, url: '', notes });
  if (!built.ok) { showToast(built.error); return; }
  weekdays.forEach(wd => {
    courses.push({ id: uuid(), type, instructor, crn: '', ...built.patch, weekday: wd });
  });
  saveData();
  renderCalendar(); renderEventsList(); renderSchedule();
  addCourseOverlay.classList.remove('active');
  const wdNames = weekdays.map(wd => '周' + ['日','一','二','三','四','五','六'][wd === 7 ? 0 : wd]).join('、');
  showToast(`已添加 ${name}（${wdNames}），日历与课表已同步`);
};

/* ================================================================
   更新日志弹窗
================================================================ */
function renderChangelog() {
  const list = document.getElementById('changelogList');
  list.innerHTML = CHANGELOG.map((v, i) => `
    <div class="cl-ver">
      <div class="cl-ver-head">
        <span class="cl-version">${v.version}</span>
        ${i === 0 ? '<span class="cl-badge">当前版本</span>' : ''}
        <span class="cl-date">${v.date}</span>
      </div>
      <ul>${v.items.map(it => `<li>${escapeHtml(it)}</li>`).join('')}</ul>
    </div>
  `).join('');
}
const changelogOverlay = document.getElementById('changelogOverlay');
document.getElementById('changelogBtn').onclick = () => {
  renderChangelog();
  changelogOverlay.classList.add('active');
};
document.getElementById('changelogCloseBtn').onclick = () => changelogOverlay.classList.remove('active');
document.getElementById('checkUpdateBtn').onclick = (e) => manualCheckUpdate(e.currentTarget);
document.getElementById('msgBoardBtn2').onclick = () => {
  changelogOverlay.classList.remove('active');
  openMessageBoard();
};
document.getElementById('msgBoardTopBtn').onclick = () => openMessageBoard();
document.getElementById('refreshPageBtn').onclick = () => location.reload();
changelogOverlay.onclick = (e) => {
  if (e.target === changelogOverlay) changelogOverlay.classList.remove('active');
};

/* ================================================================
   初始化
================================================================ */
loadData();
if (!selectedDate) selectedDate = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
renderCalendar();
renderEventsList();
renderSchedule();
updateReminderStatus();
setInterval(checkReminders, 15000);
checkReminders();

/* ================================================================
   账户系统（Supabase）：登录 / 注册 / 每会话解锁 / 云端同步
   - 课表存 timetables 表（行级隔离，仅本人可读写）
   - 每台设备每次新会话需输密码解锁（sessionStorage 记住本会话）
   - 未配置 SUPABASE_URL 时自动跳过（本地模式）
================================================================ */
function hideLock() {
  document.getElementById('lockOverlay').classList.add('hidden');
}

function authErr(msg) {
  const el = document.getElementById('authErr');
  if (el) el.textContent = msg || '';
}

function authBusy(on) {
  const btn = document.getElementById('authBtn');
  if (btn) { btn.disabled = on; btn.textContent = on ? '请稍候' : (btn.dataset.label || btn.textContent); }
}

function renderAuth(mode) {
  // mode: 'login' 登录 | 'register' 注册（两遍密码校验）
  const overlay = document.getElementById('lockOverlay');
  overlay.classList.remove('hidden');
  const isLogin = mode === 'login';
  overlay.innerHTML = `
    <div class="lock-card">
      <div class="auth-tabs">
        <button class="auth-tab ${isLogin ? 'active' : ''}" id="tabLogin">登录</button>
        <button class="auth-tab ${!isLogin ? 'active' : ''}" id="tabRegister">注册</button>
      </div>
      ${isLogin ? `
      <input type="email" id="authEmail" class="lock-input" placeholder="邮箱" autocomplete="email" value="${escapeHtml(localStorage.getItem(LAST_EMAIL_KEY) || '')}">
      <input type="password" id="authPw" class="lock-input" maxlength="64" placeholder="密码" autocomplete="current-password">
      <label class="lock-stay"><input type="checkbox" id="authStay" checked>保持登录，下次免输密码</label>
      ` : `
      <input type="email" id="authEmail" class="lock-input" placeholder="邮箱" autocomplete="email">
      <input type="password" id="authPw1" class="lock-input" maxlength="64" placeholder="设置密码（至少 6 位）" autocomplete="new-password">
      <input type="password" id="authPw2" class="lock-input" maxlength="64" placeholder="再输入一遍确认" autocomplete="new-password">
      `}
      <div class="lock-err" id="authErr"></div>
      <button class="lock-btn" id="authBtn" data-label="${isLogin ? '登录' : '注册并创建课表'}">${isLogin ? '登录' : '注册并创建课表'}</button>
      ${isLogin ? '<button class="lock-reset" id="authForgot">忘记密码？发送重置邮件</button>' : ''}
    </div>`;
  document.getElementById('tabLogin').onclick = () => renderAuth('login');
  document.getElementById('tabRegister').onclick = () => renderAuth('register');
  document.getElementById('authBtn').onclick = () => doAuth(mode);
  overlay.querySelectorAll('.lock-input').forEach((inp, idx, arr) => {
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && idx === arr.length - 1) doAuth(mode); });
  });
  const forgot = document.getElementById('authForgot');
  if (forgot) forgot.onclick = async () => {
    const email = (document.getElementById('authEmail').value || '').trim();
    if (!email) { authErr('先填写邮箱，再点击发送重置邮件'); return; }
    authErr(''); authBusy(true);
    const { error } = await sb.auth.resetPasswordForEmail(email);
    authBusy(false);
    authErr(error ? '重置邮件发送失败：' + error.message : '重置邮件已发送，请到邮箱查收');
  };
  setTimeout(() => { const inp = document.getElementById('authEmail'); if (inp) inp.focus(); }, 150);
}

async function doAuth(mode) {
  const email = (document.getElementById('authEmail').value || '').trim();
  authErr('');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { authErr('请输入有效的邮箱地址'); return; }
  if (mode === 'login') {
    const pw = document.getElementById('authPw').value;
    if (!pw) { authErr('请输入密码'); return; }
    authBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email, password: pw });
    authBusy(false);
    if (error) { authErr(error.message === 'Invalid login credentials' ? '邮箱或密码错误' : '登录失败：' + error.message); return; }
    localStorage.setItem(LAST_EMAIL_KEY, email);
    if (document.getElementById('authStay') && document.getElementById('authStay').checked) localStorage.setItem(STAY_KEY, '1');
    else localStorage.removeItem(STAY_KEY);
    sessionStorage.setItem(UNLOCK_KEY, '1');
    await enterApp();
  } else {
    const pw1 = document.getElementById('authPw1').value;
    const pw2 = document.getElementById('authPw2').value;
    if (pw1.length < 6) { authErr('密码至少 6 位'); return; }
    if (pw1 !== pw2) { authErr('两次输入的密码不一致，请重新输入'); return; }
    authBusy(true);
    const { data, error } = await sb.auth.signUp({ email, password: pw1 });
    authBusy(false);
    if (error) { authErr('注册失败：' + error.message); return; }
    if (!data.session) { authErr('注册成功！请先到邮箱点击验证邮件，再回来登录'); return; }
    localStorage.setItem(LAST_EMAIL_KEY, email);
    localStorage.setItem(STAY_KEY, '1');
    sessionStorage.setItem(UNLOCK_KEY, '1');
    await enterApp();
  }
}

// 已有会话 → 解锁进入（勾选过「保持登录」则新会话免输密码）
function renderUnlock() {
  const overlay = document.getElementById('lockOverlay');
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="lock-card">
      <div class="lock-title">输入密码解锁</div>
      <div class="lock-sub">${currentUser.email}</div>
      <input type="password" id="authPw" class="lock-input" maxlength="64" placeholder="密码" autocomplete="current-password">
      <div class="lock-err" id="authErr"></div>
      <button class="lock-btn" id="authBtn" data-label="解锁">解锁</button>
      <button class="lock-reset" id="authSwitch">退出登录，切换账号</button>
    </div>`;
  const submit = async () => {
    const pw = document.getElementById('authPw').value;
    if (!pw) { authErr('请输入密码'); return; }
    authErr(''); authBusy(true);
    const { error } = await sb.auth.signInWithPassword({ email: currentUser.email, password: pw });
    authBusy(false);
    if (error) {
      authErr(error.message === 'Invalid login credentials' ? '密码错误，请重试' : '解锁失败：' + error.message);
      document.getElementById('authPw').value = '';
      return;
    }
    sessionStorage.setItem(UNLOCK_KEY, '1');
    hideLock();
    await loadAccountData();
    startMsgPolling();
    updateAccountBar();
  };
  document.getElementById('authBtn').onclick = submit;
  document.getElementById('authPw').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  document.getElementById('authSwitch').onclick = async () => {
    await sb.auth.signOut();
    currentUser = null;
    sessionStorage.removeItem(UNLOCK_KEY);
    localStorage.removeItem(STAY_KEY);
    renderAuth('login');
  };
  setTimeout(() => { const inp = document.getElementById('authPw'); if (inp) inp.focus(); }, 150);
}

async function loadCalendarFromCloud() {
  if (!sb || !currentUser) return;
  try {
    const { data, error } = await sb.from('user_settings').select('calendar').eq('user_id', currentUser.id).maybeSingle();
    if (error) { console.warn('校历云端读取失败', error.message); return; }
    if (data && data.calendar && Array.isArray(data.calendar.semesters)) {
      SEMESTERS = data.calendar.semesters;
      EXAM_PERIODS = data.calendar.examPeriods || [];
      HOLIDAYS = data.calendar.holidays || [];
      MAKEUP_DAYS = data.calendar.makeupDays || [];
    } else {
      // 新用户 → 弹出选择
      const choice = await new Promise(resolve => {
        const old = document.getElementById('calChoiceModal');
        if (old) old.remove();
        const modal = document.createElement('div');
        modal.id = 'calChoiceModal';
        modal.className = 'modal-overlay active';
        modal.innerHTML = `
          <div class="modal">
            <header class="modal-head"><h3>选择初始校历</h3></header>
            <div class="modal-body">
              <p class="modal-lead">第一次使用，选一种校历。</p>
              <div class="choice-stack">
                <button type="button" class="choice-btn" id="choiceDefault">港中深默认校历<span>含学期、节假日和考试周</span></button>
                <button type="button" class="choice-btn" id="choiceEmpty">空白校历<span>从零开始</span></button>
              </div>
            </div>
          </div>
        `;
        document.body.appendChild(modal);
        document.getElementById('choiceDefault').onclick = () => { modal.remove(); resolve('default'); };
        document.getElementById('choiceEmpty').onclick = () => { modal.remove(); resolve('empty'); };
        modal.addEventListener('click', e => { if (e.target === modal) { modal.remove(); resolve('empty'); } });
      });
      if (choice === 'default') {
        SEMESTERS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.semesters));
        EXAM_PERIODS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.examPeriods));
        HOLIDAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.holidays));
        MAKEUP_DAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.makeupDays));
        showToast('已加载 CUHK 默认校历');
      } else {
        SEMESTERS = [];
        EXAM_PERIODS = [];
        HOLIDAYS = [];
        MAKEUP_DAYS = [];
        showToast('已创建空白校历');
      }
      await saveCalendarToCloud();
      renderCalendar();
    }
  } catch(e) { console.warn('校历同步异常', e); }
}

async function saveCalendarToCloud() {
  if (!sb || !currentUser) return;
  try {
    const cal = { semesters: SEMESTERS, examPeriods: EXAM_PERIODS, holidays: HOLIDAYS, makeupDays: MAKEUP_DAYS };
    const { error } = await sb.from('user_settings').upsert({
      user_id: currentUser.id, calendar: cal, updated_at: new Date().toISOString()
    });
    if (error) console.warn('校历保存失败', error.message);
  } catch(e) { console.warn('校历保存异常', e); }
}

/* ================================================================
   开屏图标 / 账户外观（v2.9.0）
   - 图标存 user_settings.icon_url（上传时压缩为 256×256 JPEG dataURL）
   - 未上传 → 默认日序图标 brand.svg
   - 开屏按"上一次登录的账户"显示：登录后写入 localStorage 缓存
================================================================ */
const DEFAULT_ICON = './brand.svg';
const LAST_USER_KEY = 'calendar_last_user_v1'; // {id, email, iconUrl}

function applySplashIcon(iconUrl, subText) {
  try {
    const img = document.getElementById('splashCrest');
    if (img) {
      const url = iconUrl || DEFAULT_ICON;
      img.onerror = () => { img.onerror = null; img.src = DEFAULT_ICON; };
      img.src = url;
    }
    const sub = document.getElementById('splashSub');
    if (sub) sub.textContent = subText || 'CUHK-Shenzhen 2026-27';
  } catch (e) {}
}

function applyFavicon(iconUrl) {
  try {
    if (!iconUrl) return;
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
    link.href = iconUrl;
  } catch (e) {}
}

function rememberLastUser(iconUrl) {
  if (!currentUser) return;
  try {
    localStorage.setItem(LAST_USER_KEY, JSON.stringify({
      id: currentUser.id, email: currentUser.email, iconUrl: iconUrl || ''
    }));
  } catch (e) {}
}

// 启动即按"上一次登录的账户"渲染开屏（无需等待网络）
(function initSplashFromLastUser() {
  try {
    const last = JSON.parse(localStorage.getItem(LAST_USER_KEY) || 'null');
    if (last && last.email) {
      applySplashIcon(last.iconUrl || DEFAULT_ICON, last.iconUrl ? last.email : 'CUHK-Shenzhen 2026-27');
    }
  } catch (e) {}
})();

// 登录后拉取云端图标并刷新开屏/ favicon / 本地缓存
async function loadUserAppearance() {
  if (!sb || !currentUser) return;
  try {
    const { data, error } = await sb.from('user_settings').select('icon_url').eq('user_id', currentUser.id).maybeSingle();
    if (error) return;
    const iconUrl = (data && data.icon_url) || '';
    rememberLastUser(iconUrl);
    applySplashIcon(iconUrl || DEFAULT_ICON, iconUrl ? currentUser.email : 'CUHK-Shenzhen 2026-27');
    applyFavicon(iconUrl);
  } catch (e) { /* 静默 */ }
}

// 图片文件 → 居中裁剪为正方形 → 压缩 JPEG dataURL（控制在 ~100KB 内）
function fileToSquareDataUrl(file, size) {
  size = size || 256;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = size; canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          const scale = Math.max(size / img.width, size / img.height);
          const w = img.width * scale, h = img.height * scale;
          ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
        } catch (e) { reject(e); }
      };
      img.onerror = () => reject(new Error('图片读取失败'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

async function saveUserIcon(dataUrl) {
  if (!sb || !currentUser) return;
  const { error } = await sb.from('user_settings').upsert({
    user_id: currentUser.id, icon_url: dataUrl, updated_at: new Date().toISOString()
  });
  if (error) throw new Error(error.message);
  rememberLastUser(dataUrl);
  applySplashIcon(dataUrl || DEFAULT_ICON, dataUrl ? currentUser.email : 'CUHK-Shenzhen 2026-27');
  applyFavicon(dataUrl);
}

function openIconSettings() {
  if (!currentUser) { showToast('请先登录'); return; }
  const old = document.getElementById('iconSettingsModal');
  if (old) old.remove();
  let last = null;
  try { last = JSON.parse(localStorage.getItem(LAST_USER_KEY) || 'null'); } catch (e) {}
  const curIcon = (last && last.id === currentUser.id && last.iconUrl) || '';
  const modal = document.createElement('div');
  modal.id = 'iconSettingsModal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal">
      <header class="modal-head">
        <h3>开屏图标</h3>
        <button type="button" class="modal-close" id="iconSetClose" aria-label="关闭" title="关闭">${uiIcon('close')}</button>
      </header>
      <div class="modal-body modal-center">
        <img id="iconPreview" src="${curIcon || DEFAULT_ICON}" alt="图标预览"
          style="width:120px; height:120px; border-radius:22px; object-fit:cover; box-shadow:0 6px 20px rgba(0,0,0,0.18); border:1px solid #eee;"
          onerror="this.onerror=null;this.src='${DEFAULT_ICON}';">
        <p style="margin:12px 0 4px; font-size:13px; color:#2c3550; font-weight:600;">当前账户：${escapeHtml(currentUser.email)}</p>
        <p style="margin:0 0 16px; font-size:12px; color:#98a0b3; line-height:1.6;">上传方形图片最佳；会自动居中裁剪为 256×256。<br>默认使用日序图标。</p>
        <input type="file" id="iconFileInput" accept="image/*" style="display:none;">
        <div class="choice-stack">
          <button type="button" class="btn btn-primary" id="iconPickBtn">${uiIcon('upload')} 选择图片</button>
          <button type="button" class="btn btn-danger" id="iconResetBtn">${uiIcon('undo')} 恢复默认图标</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.getElementById('iconSetClose').onclick = () => modal.remove();
  const fileInput = document.getElementById('iconFileInput');
  document.getElementById('iconPickBtn').onclick = () => fileInput.click();
  fileInput.onchange = async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { showToast('请选择图片文件'); return; }
    if (file.size > 15 * 1024 * 1024) { showToast('图片过大，请选择 15MB 以内的图片'); return; }
    const btn = document.getElementById('iconPickBtn');
    btn.disabled = true; btn.textContent = '上传中…';
    try {
      const dataUrl = await fileToSquareDataUrl(file, 256);
      await saveUserIcon(dataUrl);
      document.getElementById('iconPreview').src = dataUrl;
      showToast('图标已保存，下次开屏生效');
      modal.remove();
    } catch (e) {
      showToast('上传失败：' + (e.message || e));
      btn.disabled = false; btn.textContent = '选择图片';
    }
  };
  document.getElementById('iconResetBtn').onclick = async () => {
    if (!confirm('恢复为日序图标？')) return;
    try {
      await saveUserIcon('');
      document.getElementById('iconPreview').src = DEFAULT_ICON;
      showToast('已恢复默认图标');
      modal.remove();
    } catch (e) {
      showToast('操作失败：' + (e.message || e));
    }
  };
}

function openTutorial() {
  const old = document.getElementById('tutorialModal');
  if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = 'tutorialModal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal modal-wide">
      <header class="modal-head">
        <h3>使用说明</h3>
        <button type="button" class="modal-close" id="tutorialClose" aria-label="关闭" title="关闭">${uiIcon('close')}</button>
      </header>
      <div class="modal-body tutorial-body">
        <h4>添加课程</h4>
        <p>在课表工具栏点「加课」，填写课程名、星期、时间和地点。</p>
        <h4>退课</h4>
        <p>点「退课」，勾选要删除的课，再确认。</p>
        <h4>拖动换课</h4>
        <p>在课表上长按课程块约 0.3 秒（手机会震动），拖到目标时间。直接滑动不会误触。</p>
        <h4>撤销</h4>
        <p>拖动之后会出现「撤销」，可以退回上一次。</p>
        <h4>多课表</h4>
        <p>「更多」里可以切换、新建、重命名或删除课表。每份课表单独存在云端。</p>
        <h4>课件</h4>
        <p>点课程块，再点「课件」，可以上传 PDF 或图片。同名课程的不同时间段共用这些文件。</p>
        <h4>课件同步</h4>
        <p>登录之后，课件会上传到当前账户，其他设备登录同一账户就能看到。</p>
        <h4>校历</h4>
        <p>「更多」里的「校历设置」可以增删节假日，只影响当前账户。</p>
        <h4>留言</h4>
        <p>右上角「留言」可以收发消息。长按或右键一条消息可以复制或转发。</p>
        <h4>开屏图标</h4>
        <p>「更多」里的「开屏图标」可以换成自己的图片。不设置就用校徽。</p>
        <h4>账户</h4>
        <p>登录时勾选「保持登录」，下次打开不用再输密码。退出登录会取消这项。</p>
        <h4>检查更新</h4>
        <p>打开「日志」，点「检查更新」。有新版本会刷新页面。</p>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.getElementById('tutorialClose').onclick = () => modal.remove();
}

function openCalendarSettings() {
  const old = document.getElementById('calSettingsModal');
  if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = 'calSettingsModal';
  modal.className = 'modal-overlay active';
  const showLoadDefault = SEMESTERS.length === 0;
  modal.innerHTML = `
    <div class="modal modal-wide">
      <header class="modal-head">
        <h3>校历设置</h3>
        <button type="button" class="modal-close" id="calSettingsClose" aria-label="关闭" title="关闭">${uiIcon('close')}</button>
      </header>
      <div class="modal-body">
        <h4>节假日</h4>
        <div id="holidayList" style="display:flex; flex-direction:column; gap:6px; margin-bottom:10px;"></div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <input type="text" id="newHolidayName" placeholder="名称（如：元旦）" style="flex:1; min-width:80px; padding:7px 8px; font-size:13px; border:1px solid #dfe2eb; border-radius:8px;" />
          <input type="date" id="newHolidayStart" style="flex:1; min-width:80px; padding:7px 8px; font-size:13px; border:1px solid #dfe2eb; border-radius:8px;" />
          <input type="date" id="newHolidayEnd" style="flex:1; min-width:80px; padding:7px 8px; font-size:13px; border:1px solid #dfe2eb; border-radius:8px;" />
          <button type="button" class="btn btn-primary" id="addHolidayBtn">${uiIcon('plus')} 添加</button>
        </div>
        <div class="choice-stack">
          <button type="button" class="btn" id="loadDefaultCalBtn" style="${showLoadDefault ? '' : 'display:none;'}">加载港中深默认校历</button>
          <button type="button" class="btn btn-danger" id="resetCalendarBtn" style="${showLoadDefault ? 'display:none;' : ''}">重置为默认校历</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  renderHolidayList();
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.getElementById('calSettingsClose').onclick = () => modal.remove();
  document.getElementById('addHolidayBtn').onclick = async () => {
    const name = document.getElementById('newHolidayName').value.trim();
    const start = document.getElementById('newHolidayStart').value;
    const end = document.getElementById('newHolidayEnd').value || start;
    if (!name || !start) { showToast('请填写名称和开始日期'); return; }
    HOLIDAYS.push({ name, start, end });
    HOLIDAYS.sort((a,b) => (a.start||'').localeCompare(b.start||''));
    renderHolidayList();
    document.getElementById('newHolidayName').value = '';
    document.getElementById('newHolidayStart').value = '';
    document.getElementById('newHolidayEnd').value = '';
    await saveCalendarToCloud();
    renderCalendar();
    showToast('已添加节假日');
  };
  document.getElementById('resetCalendarBtn').onclick = async () => {
    if (!confirm('重置为默认校历？所有自定义节假日将丢失。')) return;
    SEMESTERS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.semesters));
    EXAM_PERIODS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.examPeriods));
    HOLIDAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.holidays));
    MAKEUP_DAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.makeupDays));
    renderHolidayList();
    document.getElementById('loadDefaultCalBtn').style.display = 'none';
    document.getElementById('resetCalendarBtn').style.display = '';
    await saveCalendarToCloud();
    renderCalendar();
    showToast('已重置为默认校历');
  };
  const loadDefBtn = document.getElementById('loadDefaultCalBtn');
  if (loadDefBtn) loadDefBtn.onclick = async () => {
    if (!confirm('加载 CUHK 默认校历？将填充默认学期、节假日、考试期数据。')) return;
    SEMESTERS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.semesters));
    EXAM_PERIODS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.examPeriods));
    HOLIDAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.holidays));
    MAKEUP_DAYS = JSON.parse(JSON.stringify(DEFAULT_CALENDAR.makeupDays));
    renderHolidayList();
    document.getElementById('loadDefaultCalBtn').style.display = 'none';
    document.getElementById('resetCalendarBtn').style.display = '';
    await saveCalendarToCloud();
    renderCalendar();
    showToast('已加载 CUHK 默认校历');
  };
}

function renderHolidayList() {
  const list = document.getElementById('holidayList');
  if (!list) return;
  if (HOLIDAYS.length === 0) { list.innerHTML = '<div style="color:#999;font-size:13px;">暂无节假日</div>'; return; }
  list.innerHTML = HOLIDAYS.map((h, i) => `
    <div style="display:flex; align-items:center; gap:8px; padding:8px 10px; background:#f8f9fc; border-radius:8px; border:1px solid #e8eaf2;">
      <span style="flex:1; font-size:13px; font-weight:600; color:#2c3550;">${escapeHtml(h.name)}</span>
      <span style="font-size:12px; color:#888;">${h.start}${h.end !== h.start ? ' ~ ' + h.end : ''}</span>
      <button class="holiday-del" data-i="${i}" style="background:none; border:none; color:#e74c3c; cursor:pointer; font-size:16px; padding:0 4px;" aria-label="删除"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-close"></use></svg></button>
    </div>
  `).join('');
  list.querySelectorAll('.holiday-del').forEach(btn => {
    btn.onclick = async () => {
      const i = +btn.dataset.i;
      HOLIDAYS.splice(i, 1);
      renderHolidayList();
      await saveCalendarToCloud();
      renderCalendar();
      showToast('已删除');
    };
  });
}

async function enterApp() {
  const { data } = await sb.auth.getSession();
  const session = data && data.session;
  if (!session) { renderAuth('login'); return; }
  currentUser = { id: session.user.id, email: session.user.email };
  hideLock();
  updateAccountBar();
  loadUserAppearance();
  await loadCalendarFromCloud();
  await loadAccountData();
  startMsgPolling();
}

async function loadAccountData() {
  try {
    const { data, error } = await sb.from('timetables')
      .select('id,name,data,saved_at,updated_at')
      .eq('user_id', currentUser.id)
      .order('updated_at', { ascending: false });
    if (error) { showToast('云端读取失败：' + error.message); return; }
    timetables = data || [];
    if (timetables.length === 0) {
      const hasLocal = events.length > 0 || courses.length > 0;
      const isDefault = JSON.stringify({ events, courses }) === JSON.stringify({ events: [...DEFAULT_EVENTS], courses: [...DEFAULT_COURSES] });
      const declineKey = 'calendar_import_declined_' + currentUser.id;
      const shouldImport = hasLocal && !isDefault && !localStorage.getItem(declineKey)
        ? confirm('检测到本机有课表数据。\n\n是否导入到账户 ' + currentUser.email + '？\n（确定 = 导入并上传云端　取消 = 创建空白课表）')
        : false;
      if (shouldImport === false && hasLocal && !isDefault) localStorage.setItem(declineKey, '1');
      await createTimetable(shouldImport ? '我的课表' : '空白课表', {
        events: shouldImport ? [...events] : [],
        courses: shouldImport ? [...courses] : [],
        savedAt: Date.now()
      });
      syncCoursewareFromCloud().catch(() => {});
      return;
    }
    const savedActive = localStorage.getItem(ACTIVE_TT_KEY + currentUser.id);
    const target = timetables.find(t => t.id === savedActive) || timetables[0];
    // 登录/换账号一律以云端为准强制覆盖，避免本机残留上一个账号的课表
    await applyTimetableFromCloud(target, { silent: true });
    // 拉取该账户云端课件到本机
    syncCoursewareFromCloud().catch(() => {});
  } catch (e) {
    showToast('云端同步异常：' + (e.message || e));
  }
}

async function switchTimetable(id, opts) {
  const tt = timetables.find(t => t.id === id);
  if (!tt) return;
  activeTimetableId = id;
  localStorage.setItem(ACTIVE_TT_KEY + currentUser.id, id);
  const localKey = LAST_SAVED_AT_KEY + id;
  const localSavedAt = Number(localStorage.getItem(localKey) || 0);
  const cloudSavedAt = Number(tt.saved_at || (tt.data && tt.data.savedAt) || 0);
  if (cloudSavedAt > localSavedAt) {
    useTimetableData(tt.data);
    localStorage.setItem(localKey, String(cloudSavedAt));
    saveData();
    renderCalendar(); renderEventsList(); renderSchedule();
    if (!opts || !opts.silent) showToast('已切换到「' + tt.name + '」');
  } else if (localSavedAt > cloudSavedAt) {
    scheduleCloudPush(true);
    if (!opts || !opts.silent) showToast('已切换到「' + tt.name + '」');
  } else if (!opts || !opts.silent) {
    showToast('已切换到「' + tt.name + '」');
  }
  renderTimetableSwitcher();
}

// 强制以云端数据覆盖本地（登录/换账号/手动刷新时使用，杜绝显示成上一个账号的课表）
async function applyTimetableFromCloud(tt, opts) {
  activeTimetableId = tt.id;
  localStorage.setItem(ACTIVE_TT_KEY + currentUser.id, tt.id);
  useTimetableData(tt.data);
  const ts = Number(tt.saved_at || (tt.data && tt.data.savedAt) || Date.now());
  localStorage.setItem(LAST_SAVED_AT_KEY + tt.id, String(ts));
  saveData();
  renderCalendar(); renderEventsList(); renderSchedule();
  renderTimetableSwitcher();
  if (!opts || !opts.silent) showToast('已加载「' + tt.name + '」');
}

// 刷新课表：强制从云端重新拉取当前账号课表与校历（解决换账号后仍显示旧课表）
async function forceRefreshSchedule() {
  if (!sb || !currentUser) { showToast('请先登录后再刷新课表'); return; }
  const btn = document.getElementById('refreshSchedBtn');
  if (btn) { btn.disabled = true; btn.textContent = '刷新中'; }
  try {
    const { data, error } = await sb.from('timetables')
      .select('id,name,data,saved_at,updated_at')
      .eq('user_id', currentUser.id)
      .order('updated_at', { ascending: false });
    if (error) throw new Error(error.message);
    timetables = data || [];
    if (timetables.length === 0) {
      events = []; courses = []; saveData();
      renderCalendar(); renderEventsList(); renderSchedule(); renderTimetableSwitcher();
      showToast('已刷新（当前账号暂无课表）');
    } else {
      const savedActive = localStorage.getItem(ACTIVE_TT_KEY + currentUser.id);
      const target = timetables.find(t => t.id === savedActive) || timetables[0];
      await applyTimetableFromCloud(target, { silent: true });
      showToast('课表已刷新：' + target.name);
    }
    await loadCalendarFromCloud();
    await syncCoursewareFromCloud();
  } catch (e) {
    showToast('刷新失败：' + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '刷新课表'; }
  }
}

async function createTimetable(name, initialData) {
  if (!sb || !currentUser) return;
  const savedAt = Date.now();
  const { data, error } = await sb.from('timetables').insert({
    user_id: currentUser.id, name,
    data: initialData || { events: [], courses: [], savedAt },
    saved_at: savedAt, updated_at: new Date().toISOString()
  }).select('id,name,data,saved_at,updated_at').single();
  if (error) { showToast('创建失败：' + error.message); return null; }
  timetables.unshift(data);
  await switchTimetable(data.id, { silent: true });
  showToast('已创建课表「' + name + '」');
  return data;
}

async function deleteTimetable(id) {
  if (!sb || !currentUser) return;
  if (timetables.length <= 1) { showToast('至少保留一个课表'); return; }
  const t = timetables.find(x => x.id === id);
  if (!t) return;
  if (!confirm('删除课表「' + t.name + '」？此操作不可恢复。')) return;
  const { error } = await sb.from('timetables').delete().eq('id', id);
  if (error) { showToast('删除失败：' + error.message); return; }
  timetables = timetables.filter(x => x.id !== id);
  localStorage.removeItem(LAST_SAVED_AT_KEY + id);
  if (activeTimetableId === id) {
    await switchTimetable(timetables[0].id);
  } else {
    renderTimetableSwitcher();
  }
  showToast('已删除');
}

async function renameTimetable(id) {
  if (!sb || !currentUser) return;
  const t = timetables.find(x => x.id === id);
  if (!t) return;
  const name = prompt('重命名课表「' + t.name + '」：', t.name);
  if (!name || !name.trim() || name.trim() === t.name) return;
  const { error } = await sb.from('timetables').update({ name: name.trim(), updated_at: new Date().toISOString() }).eq('id', id);
  if (error) { showToast('重命名失败：' + error.message); return; }
  t.name = name.trim();
  renderTimetableSwitcher();
  showToast('已重命名');
}

function renderTimetableSwitcher() {
  const sel = document.getElementById('ttSelect');
  const loggedIn = !!(sb && currentUser);
  const hasTT = loggedIn && timetables.length > 0;
  // 课表管理项：必须有课表才显示
  ['moreTTRow','ttRenameBtn','ttDeleteBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = hasTT ? '' : 'none';
  });
  // 账户功能项（新建课表/退出/校历设置/自定义图标/留言）：登录即可见，与课表数量无关
  ['ttNewBtn','logoutBtn2','calSettingsBtn','iconSettingsBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = loggedIn ? '' : 'none';
  });
  if (sel && hasTT) {
    sel.innerHTML = timetables.map(t => `<option value="${t.id}" ${t.id===activeTimetableId?'selected':''}>${escapeHtml(t.name)}</option>`).join('');
  }
}

// 更多菜单折叠
function setupMoreMenu() {
  const wrap = document.getElementById('moreMenuWrap');
  const btn = document.getElementById('moreMenuBtn');
  const dd = document.getElementById('moreDropdown');
  if (!btn || !dd || !wrap) return;
  btn.onclick = (e) => {
    e.stopPropagation();
    const open = dd.style.display !== 'none';
    dd.style.display = open ? 'none' : 'flex';
  };
  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) dd.style.display = 'none';
  });
  const tutBtn = document.getElementById('tutorialBtn');
  if (tutBtn) tutBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; openTutorial(); };
  const msgBtn = document.getElementById('msgBoardBtn');
  if (msgBtn) msgBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; openMessageBoard(); };
  const auBtn = document.getElementById('adminUsersBtn');
  if (auBtn) auBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; showAdminUsersModal(); };
  const calBtn = document.getElementById('calSettingsBtn');
  if (calBtn) calBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; openCalendarSettings(); };
  const iconBtn = document.getElementById('iconSettingsBtn');
  if (iconBtn) iconBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; openIconSettings(); };
  const newBtn = document.getElementById('ttNewBtn');
  if (newBtn) newBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; const n = prompt('新课表名称：', '新课表'); if (n && n.trim()) createTimetable(n.trim()); };
  const rnBtn = document.getElementById('ttRenameBtn');
  if (rnBtn) rnBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; if (activeTimetableId) renameTimetable(activeTimetableId); };
  const delBtn = document.getElementById('ttDeleteBtn');
  if (delBtn) delBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; if (activeTimetableId) deleteTimetable(activeTimetableId); };
  const outBtn = document.getElementById('logoutBtn2');
  if (outBtn) outBtn.onclick = (e) => { e.stopPropagation(); dd.style.display = 'none'; doLogout(); };
  const sel = document.getElementById('ttSelect');
  if (sel) sel.onchange = (e) => { if (e.target.value) switchTimetable(e.target.value); };
}

function scheduleCloudPush(immediate) {
  if (!sb || !currentUser || !activeTimetableId) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(pushTimetableToCloud, immediate ? 0 : 900);
}

async function pushTimetableToCloud() {
  if (!sb || !currentUser || !activeTimetableId) return;
  try {
    const savedAt = Date.now();
    localStorage.setItem(LAST_SAVED_AT_KEY + activeTimetableId, String(savedAt));
    const { error } = await sb.from('timetables').update({
      data: { events, courses, savedAt },
      saved_at: savedAt,
      updated_at: new Date().toISOString()
    }).eq('id', activeTimetableId);
    if (error) { showToast('云端保存失败：' + error.message); return; }
    const t = timetables.find(x => x.id === activeTimetableId);
    if (t) { t.saved_at = savedAt; t.data = { events, courses, savedAt }; }
    if (currentUser && currentUser.email === OWNER_EMAIL) syncScheduleJsonToRepo();
  } catch (e) {
    showToast('云端保存异常：' + (e.message || e));
  }
}

// 主人账户保存后，把课程和日程写回仓库 schedule.json，供 GitHub Actions 的微信提醒读取。
// 只在本机存有 calendar_gh_token 时发生，不访问 Supabase 以外的课表库。
const GH_REMINDER_REPO = 'deliciouskfc/calendar-reminder';
function ghReminderToken() { return localStorage.getItem('calendar_gh_token') || ''; }
function ghReminderHeaders() { return { 'Authorization': 'Bearer ' + ghReminderToken(), 'Accept': 'application/vnd.github+json' }; }
async function syncScheduleJsonToRepo() {
  if (!ghReminderToken()) return;
  try {
    const res = await fetch('https://api.github.com/repos/' + GH_REMINDER_REPO + '/contents/schedule.json', { headers: ghReminderHeaders() });
    if (!res.ok) return;
    const j = await res.json();
    const b64 = (j.content || '').replace(/\s/g, '');
    let cur = {};
    try { cur = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)))); } catch (e) { cur = {}; }
    cur.courses = courses.map(c => ({ name: c.name, weekday: c.weekday, start: c.start, end: c.end, location: c.location || '', type: c.type || 'Lecture' }));
    cur.events = events.map(e => {
      const v = Model.presentEvent(e);
      return { title: v.title, date: v.date, start: v.start, end: v.end, allDay: v.allDay, type: v.type, location: v.location, notes: v.notes, remind: v.remind };
    });
    const body = JSON.stringify(cur, null, 2);
    const bytes = new TextEncoder().encode(body);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const put = await fetch('https://api.github.com/repos/' + GH_REMINDER_REPO + '/contents/schedule.json', {
      method: 'PUT',
      headers: Object.assign({ 'Content-Type': 'application/json' }, ghReminderHeaders()),
      body: JSON.stringify({ message: 'chore: sync schedule from app', branch: 'main', content: btoa(binary), sha: j.sha })
    });
    if (put.ok) showToast('微信提醒已同步');
  } catch (e) { /* 提醒同步失败不影响课表保存 */ }
}

function updateAccountBar() {
  const bar = document.getElementById('accountBar');
  const btn = document.getElementById('logoutBtn');
  const btn2 = document.getElementById('logoutBtn2');
  const msgBtn = document.getElementById('msgBoardBtn');
  const msgBtn2 = document.getElementById('msgBoardBtn2');
  const msgTopBtn = document.getElementById('msgBoardTopBtn');
  const auBtn = document.getElementById('adminUsersBtn');
  if (bar) bar.textContent = currentUser ? currentUser.email : (SUPABASE_READY ? '未登录' : '未启用账户（未配置 Supabase）');
  if (btn) btn.style.display = (sb && currentUser) ? '' : 'none';
  if (btn2) btn2.style.display = (sb && currentUser) ? '' : 'none';
  if (msgBtn) msgBtn.style.display = (sb && currentUser) ? '' : 'none';
  if (msgBtn2) msgBtn2.style.display = (sb && currentUser) ? '' : 'none';
  if (msgTopBtn) msgTopBtn.style.display = (sb && currentUser) ? '' : 'none';
  if (auBtn) auBtn.style.display = (sb && currentUser && isAdminUser()) ? '' : 'none';
}

function doLogout() {
  if (!confirm('退出当前账户？\n本机数据保留，但其他设备将看不到最新修改。')) return;
  sb.auth.signOut().then(() => {
    currentUser = null;
    activeTimetableId = null;
    timetables = [];
    msgCache = [];
    clearInterval(msgTimer);
    sessionStorage.removeItem(UNLOCK_KEY);
    localStorage.removeItem(STAY_KEY);
    updateAccountBar();
    renderTimetableSwitcher();
    renderAuth('login');
  });
}

(async function initAccount() {
  if (!SUPABASE_READY || !window.supabase) { sb = null; updateAccountBar(); return; }
  try { sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); } catch (e) { sb = null; return; }
  const lb = document.getElementById('logoutBtn');
  if (lb) lb.onclick = doLogout;
  const lb2 = document.getElementById('logoutBtn2');
  if (lb2) lb2.onclick = doLogout;
  const sel = document.getElementById('ttSelect');
  if (sel) sel.onchange = (e) => { if (e.target.value) switchTimetable(e.target.value); };
  const newBtn = document.getElementById('ttNewBtn');
  if (newBtn) newBtn.onclick = async () => {
    const name = prompt('新课表名称：', '新课表');
    if (!name || !name.trim()) return;
    await createTimetable(name.trim());
  };
  const rnBtn = document.getElementById('ttRenameBtn');
  if (rnBtn) rnBtn.onclick = () => { if (activeTimetableId) renameTimetable(activeTimetableId); };
  const delBtn = document.getElementById('ttDeleteBtn');
  if (delBtn) delBtn.onclick = () => { if (activeTimetableId) deleteTimetable(activeTimetableId); };
  const calBtn = document.getElementById('calSettingsBtn');
  if (calBtn) calBtn.onclick = () => openCalendarSettings();
  const tutBtn = document.getElementById('tutorialBtn');
  if (tutBtn) tutBtn.onclick = () => openTutorial();
  setupMoreMenu();
  const { data } = await sb.auth.getSession();
  const session = data && data.session;
  if (!session) { renderAuth('login'); return; }
  currentUser = { id: session.user.id, email: session.user.email };
  loadUserAppearance();
  if (sessionStorage.getItem(UNLOCK_KEY) === '1' || localStorage.getItem(STAY_KEY) === '1') {
    hideLock();
    updateAccountBar();
    await loadCalendarFromCloud();
    await loadAccountData();
    startMsgPolling();
  } else {
    renderUnlock();
  }
})();

/* ================================================================
   留言板（v2.4.0）
   - 管理员可给任何注册用户留言并查看其课表（只读）
   - 普通用户可回复收到的留言，也可给管理员发新留言
================================================================ */
const ADMIN_EMAILS = ['2214077724@qq.com', '3057278447@qq.com'];
const isAdminUser = () => !!(currentUser && ADMIN_EMAILS.includes(String(currentUser.email || '').toLowerCase()));
// 删除留言权限仅限 22140（超级管理员），与服务器端 is_super_admin() 保持一致
const isSuperAdmin = () => !!(currentUser && String(currentUser.email || '').toLowerCase() === OWNER_EMAIL);

let msgCache = [];          // 与我相关的所有留言
let msgTimer = null;        // 未读轮询
let msgPollMs = 10000;      // 当前轮询间隔（留言板打开时 1 秒，关闭时 10 秒）
let msgThreadPeer = null;   // 当前会话对象 {id, email}

async function loadMessages(silent) {
  if (!sb || !currentUser) return;
  try {
    const { data, error } = await sb.from('messages').select('*').order('created_at', { ascending: true });
    if (error) {
      if (!silent) showToast('留言读取失败：' + error.message);
      const lv = document.getElementById('msgListView');
      if (lv && document.getElementById('msgBoardModal')) {
        lv.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-bell"></use></svg> 留言读取失败：${escapeHtml(error.message)}<br><br>点击「刷新」重试</div>`;
      }
      return;
    }
    // 合并而非覆盖：保留尚未落库的本地临时气泡（避免被轮询冲掉）
    const localOnly = msgCache.filter(m => String(m.id).startsWith('local-'));
    msgCache = data || [];
    localOnly.forEach(l => {
      const dup = msgCache.some(m => m.sender_id === l.sender_id && m.content === l.content && Math.abs(new Date(m.created_at) - new Date(l.created_at)) < 120000);
      if (!dup) msgCache.push(l);
    });
    msgCache.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    updateMsgBadge();
    // 留言板开着时：实时刷新当前视图（会话窗口刷新+自动已读；列表视图同步刷新）
    const tv = document.getElementById('msgThreadView');
    if (msgThreadPeer && tv && tv.style.display !== 'none') {
      showMsgThread();
      markThreadRead(msgThreadPeer.id);
    } else if (document.getElementById('msgBoardModal') && !document.getElementById('adminUsersModal')) {
      showMsgList();
    }
  } catch (e) { /* 静默 */ }
}

function updateMsgBadge() {
  const n = currentUser ? msgCache.filter(m => m.recipient_id === currentUser.id && !m.is_read).length : 0;
  const menuBtn = document.getElementById('msgBoardBtn');
  if (menuBtn) setIconLabel(menuBtn, 'chat', n > 0 ? `留言板（${n}）` : '留言板');
  const clBtn = document.getElementById('msgBoardBtn2');
  if (clBtn) setIconLabel(clBtn, 'chat', n > 0 ? `留言板（${n}）` : '留言板');
  const badge = document.getElementById('msgTopBadge');
  if (badge) {
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.style.display = n > 0 ? 'flex' : 'none';
  }
}

function startMsgPolling(ms) {
  msgPollMs = ms || 15000;
  setupMsgRealtime();
  setupMsgNotify();
  clearInterval(msgTimer);
  if (!sb || !currentUser) return;
  loadMessages(true);
  msgTimer = setInterval(() => {
    // 留言板已关闭时，从 3 秒兜底轮询自动降回 15 秒（实时推送为主）
    if (msgPollMs === 3000 && !document.getElementById('msgBoardModal')) { startMsgPolling(); return; }
    loadMessages(true);
    // 每 60 秒把最新令牌同步给 Realtime，防止令牌刷新后推送失效
    if (sb && currentUser && msgRealtimeOk && Date.now() - msgLastSetAuth > 60000) {
      msgLastSetAuth = Date.now();
      sb.auth.getSession().then(s2 => {
        const t = s2 && s2.data && s2.data.session ? s2.data.session.access_token : null;
        if (t) sb.realtime.setAuth(t);
      }).catch(() => {});
    }
  }, msgPollMs);
}

/* ---------- 实时推送（Supabase Realtime）：留言变动服务器立即下发 ---------- */
let msgChannel = null;
let msgChannelUid = null;
let msgRealtimeOk = false;
let msgRtRetryTimer = null;
let msgLastSetAuth = 0;

function updateMsgRealtimeStatus() {
  const footer = document.getElementById('msgFooter');
  if (!footer) return;
  let st = document.getElementById('msgRtStatus');
  if (!st) {
    st = document.createElement('div');
    st.id = 'msgRtStatus';
    st.style.cssText = 'width:100%; font-size:11px; color:#98a0b3; margin-bottom:2px;';
    footer.insertBefore(st, footer.firstChild);
  }
  st.textContent = msgRealtimeOk ? '实时推送已连接' : '推送未连接，轮询模式';
  st.style.color = msgRealtimeOk ? '#2e9e5b' : '#c07f00';
}

async function setupMsgRealtime() {
  if (!sb || !currentUser) return;
  if (msgChannel && msgChannelUid === currentUser.id) return; // 当前用户已建立推送
  try {
    if (msgChannel) { sb.removeChannel(msgChannel); msgChannel = null; }
    if (msgRtRetryTimer) { clearTimeout(msgRtRetryTimer); msgRtRetryTimer = null; }
    msgRealtimeOk = false;
    msgChannelUid = currentUser.id;
    // 关键：恢复登录（getSession）不会触发认证事件，必须显式把用户令牌交给 Realtime，否则服务器不推送
    try {
      const ses = await sb.auth.getSession();
      const token = ses && ses.data && ses.data.session ? ses.data.session.access_token : null;
      if (token) { sb.realtime.setAuth(token); msgLastSetAuth = Date.now(); }
    } catch (e) { /* 静默 */ }
    msgChannel = sb.channel('msg-board-' + currentUser.id.slice(0, 8))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' },
        (payload) => { onMsgPush(payload); })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          msgRealtimeOk = true;
          updateMsgRealtimeStatus();
          loadMessages(true); // 订阅成功后校准一次全量数据
        } else {
          // CHANNEL_ERROR / TIMED_OUT / CLOSED：5 秒后自动重建通道（轮询继续兜底）
          msgRealtimeOk = false;
          updateMsgRealtimeStatus();
          if (!msgRtRetryTimer && sb && currentUser) {
            msgRtRetryTimer = setTimeout(() => { msgRtRetryTimer = null; msgChannel = null; setupMsgRealtime(); }, 5000);
          }
        }
      });
  } catch (e) { /* 实时推送不可用时静默，轮询兜底 */ }
}

/* ---------- Broadcast 即时通知（纯消息转发，不依赖数据库复制管道） ---------- */
let msgNotifyChannel = null;

function setupMsgNotify() {
  if (!sb || !currentUser) return;
  if (msgNotifyChannel) return;
  try {
    msgNotifyChannel = sb.channel('msg-notify')
      .on('broadcast', { event: 'new-msg' }, (m) => {
        try { const p = m.payload || {}; if (currentUser && p.to === currentUser.id) loadMessages(true); } catch (e) {}
      })
      .on('broadcast', { event: 'msg-read' }, (m) => {
        try { const p = m.payload || {}; if (currentUser && p.to === currentUser.id) loadMessages(true); } catch (e) {}
      })
      .subscribe(() => {});
  } catch (e) { /* 不可用时静默，轮询兜底 */ }
}

function msgNotifyBroadcast(event, to) {
  try {
    if (msgNotifyChannel && currentUser && to) {
      msgNotifyChannel.send({ type: 'broadcast', event: event, payload: { to: to, from: currentUser.id } });
    }
  } catch (e) { /* 静默 */ }
}

function onMsgPush(payload) {
  try {
    const me = currentUser ? currentUser.id : null;
    if (!me) return;
    if (payload.event === 'INSERT' && payload.new) {
      const m = payload.new;
      if (m.sender_id !== me && m.recipient_id !== me) return; // 与我无关的留言忽略
      if (!msgCache.some(x => x.id === m.id)) {
        // 移除被服务器记录替换的本地临时气泡，避免重复
        msgCache = msgCache.filter(x => !(String(x.id).startsWith('local-') && x.sender_id === m.sender_id && x.content === m.content && Math.abs(new Date(x.created_at) - new Date(m.created_at)) < 300000));
        msgCache.push(m);
        msgCache.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
      }
    } else if (payload.event === 'UPDATE' && payload.new) {
      const idx = msgCache.findIndex(x => x.id === payload.new.id);
      if (idx >= 0) msgCache[idx] = { ...msgCache[idx], ...payload.new };
    } else if (payload.event === 'DELETE' && payload.old) {
      msgCache = msgCache.filter(x => x.id !== payload.old.id);
    } else { return; }
    updateMsgBadge();
    // 留言板正开着则实时刷新界面
    if (document.getElementById('msgBoardModal')) {
      const tv = document.getElementById('msgThreadView');
      if (msgThreadPeer && tv && tv.style.display !== 'none') {
        showMsgThread();
        if (payload.event === 'INSERT') markThreadRead(msgThreadPeer.id);
      } else {
        showMsgList();
      }
    }
  } catch (e) { /* 静默 */ }
}

// 按会话对象分组：[{peer, last, unread, count}]
function msgConversations() {
  if (!currentUser) return [];
  const map = new Map();
  for (const m of msgCache) {
    const mine = m.sender_id === currentUser.id;
    const peer = { id: mine ? m.recipient_id : m.sender_id, email: mine ? (m.recipient_email || '（已注销）') : (m.sender_email || '（未知用户）') };
    if (!map.has(peer.id)) map.set(peer.id, { peer, last: m, unread: 0, count: 0 });
    const c = map.get(peer.id);
    c.count++;
    if ((m.created_at || '') >= (c.last.created_at || '')) c.last = m;
    if (!mine && !m.is_read) c.unread++;
  }
  return [...map.values()].sort((a, b) => (b.last.created_at || '').localeCompare(a.last.created_at || ''));
}

function fmtMsgTime(t) {
  if (!t) return '';
  const d = new Date(t);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const sameDay = new Date(d); sameDay.setHours(0, 0, 0, 0);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (sameDay.getTime() === today.getTime()) return hm;
  if (sameDay.getTime() === today.getTime() - 86400000) return '昨天 ' + hm;
  return `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

function openMessageBoard() {
  if (!sb || !currentUser) { showToast('请先登录后再使用留言板'); return; }
  const old = document.getElementById('msgBoardModal');
  if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = 'msgBoardModal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal modal-chat">
      <header class="modal-head">
        <h3 id="msgTitle">留言板</h3>
        <button type="button" class="btn btn-danger" id="msgClearThreadBtn" style="display:none;">清空</button>
        <button type="button" class="modal-close" id="msgClose" aria-label="关闭" title="关闭">${uiIcon('close')}</button>
      </header>
      <div id="msgListView" style="flex:1; overflow-y:auto; padding:12px 14px; display:flex; flex-direction:column; gap:8px; -webkit-overflow-scrolling:touch;"></div>
      <div id="msgThreadView" style="flex:1; overflow:hidden; display:none; flex-direction:column;">
        <div id="msgThreadList" style="flex:1; overflow-y:auto; padding:12px 14px; display:flex; flex-direction:column; gap:8px; background:#f7f8fc; -webkit-overflow-scrolling:touch; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none;"></div>
        <div style="display:flex; gap:8px; padding:10px 12px; border-top:1px solid #eee; flex-shrink:0; align-items:center;">
          <input id="msgReplyInput" type="text" placeholder="输入留言内容..." style="flex:1; padding:10px 12px; font-size:15px; border:1px solid #dfe2eb; border-radius:10px; outline:none;" />
          <label id="msgFileBtn" class="btn" title="发送文件">${uiIcon('attach')} 文件<input type="file" id="msgFileInput" style="display:none;" accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip" /></label>
          <button type="button" class="btn btn-primary" id="msgSendBtn">${uiIcon('mail')} 发送</button>
        </div>
      </div>
      <div id="msgFooter" style="padding:10px 14px; border-top:1px solid #eee; display:flex; gap:8px; flex-wrap:wrap; flex-shrink:0;"></div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) { hideMsgActionMenu(); modal.remove(); } });
  document.getElementById('msgClose').onclick = () => { hideMsgActionMenu(); modal.remove(); };
  // 会话内清空按钮（仅 22140 超级管理员可见）
  document.getElementById('msgClearThreadBtn').onclick = clearThreadMsgs;
  // 长按（手机0.5秒）/ 右键（电脑）弹出消息操作菜单：复制 / 转发 / 删除（删除仅 22140 超管）
  const tlist = document.getElementById('msgThreadList');
  let lpTimer = null;
  const stopLp = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; } };
  tlist.addEventListener('contextmenu', (e) => {
    const b = e.target.closest('.msg-bubble');
    if (!b) return;
    e.preventDefault();
    showMsgActionMenu(e.clientX, e.clientY, b.dataset.id);
  });
  tlist.addEventListener('touchstart', (e) => {
    const b = e.target.closest('.msg-bubble');
    if (!b) return;
    stopLp();
    const touch = e.touches[0];
    const tid = b.dataset.id;
    lpTimer = setTimeout(() => {
      lpTimer = null;
      if (navigator.vibrate) { try { navigator.vibrate(30); } catch (err) {} }
      showMsgActionMenu(touch.clientX, touch.clientY, tid);
    }, 500);
  }, { passive: true });
  tlist.addEventListener('touchend', stopLp);
  tlist.addEventListener('touchmove', stopLp);
  tlist.addEventListener('touchcancel', stopLp);
  // 点击标题返回会话列表
  document.getElementById('msgTitle').onclick = () => showMsgList();
  // 每次打开都实时拉取最新留言
  document.getElementById('msgListView').innerHTML = '<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">加载中...</div>';
  startMsgPolling(3000); // 留言板打开期间 3 秒兜底轮询（实时推送为主）
  updateMsgRealtimeStatus();
  loadMessages().then(() => { if (document.getElementById('msgBoardModal')) showMsgList(); });
}

// 会话列表视图
function showMsgList() {
  msgThreadPeer = null;
  msgForwardText = null;   // 返回会话列表 = 取消未完成的转发
  msgForwardFileMeta = null;
  const listView = document.getElementById('msgListView');
  const threadView = document.getElementById('msgThreadView');
  const footer = document.getElementById('msgFooter');
  if (!listView || !threadView) return;
  document.getElementById('msgTitle').textContent = '留言板';
  const cbtnL = document.getElementById('msgClearThreadBtn');
  if (cbtnL) cbtnL.style.display = 'none';
  threadView.style.display = 'none';
  listView.style.display = 'flex';
  footer.style.display = 'flex';

  const convs = msgConversations();
  if (convs.length === 0) {
    listView.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:28px 10px;">暂无留言${isAdminUser() ? '<br><br>点击下方「写新留言」给其他用户发送第一条留言吧' : '<br><br>管理员给你留言后会显示在这里'}</div>`;
  } else {
    listView.innerHTML = convs.map(c => {
      const mine = c.last.sender_id === currentUser.id;
      const preview = escapeHtml(String(c.last.content || '').slice(0, 40)) + (String(c.last.content || '').length > 40 ? '…' : '');
      return `
        <div class="msg-conv-item" data-uid="${c.peer.id}" style="display:flex; align-items:center; gap:10px; padding:12px; border:1px solid #eceef5; border-radius:12px; cursor:pointer; background:#fff;">
          <div style="width:40px; height:40px; border-radius:50%; background:var(--accent); color:var(--accent-ink); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0;">${uiIcon(c.peer.email === currentUser.email ? 'shield' : 'user')}</div>
          <div style="flex:1; min-width:0;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <span style="font-size:14px; font-weight:600; color:#2c3550; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(c.peer.email)}${c.peer.email === currentUser.email ? '（我）' : ''}</span>
              <span style="font-size:11px; color:#98a0b3; flex-shrink:0;">${fmtMsgTime(c.last.created_at)}</span>
            </div>
            <div style="font-size:12.5px; color:#7a8299; margin-top:3px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${mine ? '我：' : ''}${preview}</div>
          </div>
          ${c.unread > 0 ? `<span style="background:#e74c3c; color:#fff; font-size:11px; min-width:20px; height:20px; border-radius:10px; display:flex; align-items:center; justify-content:center; padding:0 6px; flex-shrink:0;">${c.unread}</span>` : ''}
        </div>`;
    }).join('');
    listView.querySelectorAll('.msg-conv-item').forEach(el => {
      el.onclick = () => {
        const peer = { id: el.dataset.uid, email: el.querySelector('span').textContent.replace(/（我）$/, '') };
        openMsgThread(peer);
      };
    });
  }

  // 底部操作按钮
  let footHtml = `<button id="msgRefreshBtn" style="padding:9px 14px; border:1px solid #dfe2eb; background:#fff; border-radius:10px; font-size:13px; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-refresh"></use></svg> 刷新</button>`;
  if (isAdminUser()) {
    footHtml += `<button id="msgNewBtn" style="flex:1; padding:9px 14px; border:none; background:var(--signal); color:#fff; border-radius:10px; font-size:13px; font-weight:600; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-mail"></use></svg> 写新留言</button>`;
    // 「清空全部」仅 22140（超级管理员）可见
    if (isSuperAdmin()) footHtml += `<button id="msgClearAllBtn" style="flex:1; padding:9px 14px; border:1px solid #f2c6c6; background:#fff5f5; color:#c0392b; border-radius:10px; font-size:13px; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-trash"></use></svg> 清空全部</button>`;
  } else {
    footHtml += `<button id="msgNewBtn" style="flex:1; padding:9px 14px; border:none; background:var(--signal); color:#fff; border-radius:10px; font-size:13px; font-weight:600; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-mail"></use></svg> 联系管理员</button>`;
  }
  footer.innerHTML = footHtml;
  document.getElementById('msgRefreshBtn').onclick = async () => { await loadMessages(); showMsgList(); };
  document.getElementById('msgNewBtn').onclick = () => showMsgPicker();
  const clearAllBtn = document.getElementById('msgClearAllBtn');
  if (clearAllBtn) clearAllBtn.onclick = clearAllMyMsgs;
}

// 收件人选择视图（管理员 → 全部用户；普通用户 → 管理员）
async function showMsgPicker() {
  const listView = document.getElementById('msgListView');
  const threadView = document.getElementById('msgThreadView');
  const footer = document.getElementById('msgFooter');
  if (!listView) return;
  document.getElementById('msgTitle').textContent = '选择收件人';
  const cbtnP = document.getElementById('msgClearThreadBtn');
  if (cbtnP) cbtnP.style.display = 'none';
  threadView.style.display = 'none';
  listView.style.display = 'flex';
  footer.style.display = 'none';
  listView.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">加载中...</div>`;
  let users = [];
  try {
    const { data, error } = isAdminUser()
      ? await sb.rpc('list_all_users')
      : await sb.rpc('list_admins');
    if (error) { listView.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">加载失败：${escapeHtml(error.message)}</div>`; return; }
    users = (data || []).filter(u => u.id !== currentUser.id);
  } catch (e) {
    listView.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">加载失败</div>`;
    return;
  }
  if (users.length === 0) { listView.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">暂无可选收件人</div>`; return; }
  listView.innerHTML = `<div style="font-size:12px; color:#98a0b3; margin-bottom:2px;">共 ${users.length} 人</div>` + users.map(u => `
    <div class="msg-pick-item" data-uid="${u.id}" data-email="${escapeHtml(u.email || '')}" style="display:flex; align-items:center; gap:10px; padding:12px; border:1px solid #eceef5; border-radius:12px; cursor:pointer;">
      <div style="width:36px; height:36px; border-radius:50%; background:var(--accent); color:var(--accent-ink); display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-user"></use></svg></div>
      <span style="font-size:14px; color:#2c3550; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeHtml(u.email || '')}</span>
    </div>`).join('');
  listView.querySelectorAll('.msg-pick-item').forEach(el => {
    el.onclick = () => openMsgThread({ id: el.dataset.uid, email: el.dataset.email });
  });
}

// 会话视图
function showMsgThread() {
  const listView = document.getElementById('msgListView');
  const threadView = document.getElementById('msgThreadView');
  const footer = document.getElementById('msgFooter');
  if (!listView || !threadView || !msgThreadPeer) return;
  document.getElementById('msgTitle').textContent = msgThreadPeer.email;
  const cbtnT = document.getElementById('msgClearThreadBtn');
  if (cbtnT) cbtnT.style.display = isSuperAdmin() ? 'inline-block' : 'none';
  listView.style.display = 'none';
  footer.style.display = 'none';
  threadView.style.display = 'flex';
  const list = document.getElementById('msgThreadList');
  const stick = (list.scrollHeight - list.scrollTop - list.clientHeight) < 80;
  const msgs = msgCache.filter(m => (m.sender_id === msgThreadPeer.id && m.recipient_id === currentUser.id) || (m.sender_id === currentUser.id && m.recipient_id === msgThreadPeer.id));
  if (msgs.length === 0) {
    list.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">还没有留言，发送第一条吧</div>`;
  } else {
    list.innerHTML = msgs.map(m => {
      const mine = m.sender_id === currentUser.id;
      const html = renderMsgBody(m, mine);
      return `
        <div style="display:flex; justify-content:${mine ? 'flex-end' : 'flex-start'};">
          <div class="msg-bubble" data-id="${m.id}" style="max-width:78%; background:${mine ? 'var(--accent)' : 'var(--surface)'}; color:${mine ? 'var(--accent-ink)' : 'var(--ink)'}; padding:9px 12px; border-radius:14px; ${mine ? 'border-bottom-right-radius:4px;' : 'border-bottom-left-radius:4px; border:1px solid var(--line);'} font-size:14px; line-height:1.55; word-break:break-word; box-shadow:0 1px 3px rgba(0,0,0,0.06); cursor:default;">
            ${html}
            <div style="font-size:10.5px; margin-top:4px; opacity:0.8; text-align:right;">${fmtMsgTime(m.created_at)}${mine ? (m.is_read ? ' · <span style="color:#9dffc0; font-weight:600;">已读</span>' : ' · 未读') : ''}</div>
          </div>
        </div>`;
    }).join('');
    requestAnimationFrame(() => { if (stick) list.scrollTop = list.scrollHeight; });
  }
}

function openMsgThread(peer) {
  msgThreadPeer = peer;
  showMsgThread();
  const inp = document.getElementById('msgReplyInput');
  if (inp) {
    if (msgForwardText) { inp.value = msgForwardText; msgForwardText = null; }
    else inp.value = '';
    if (msgForwardFileMeta) {
      const f = msgForwardFileMeta; msgForwardFileMeta = null;
      const row = { sender_id: currentUser.id, sender_email: currentUser.email, recipient_id: msgThreadPeer.id, recipient_email: msgThreadPeer.email || '', content: JSON.stringify(f) };
      msgCache.push({ id: 'local-' + Date.now(), is_read: false, created_at: new Date().toISOString(), ...row });
      msgCache.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
      sb.from('messages').insert(row).then(({ error }) => { if (!error) { showToast('已转发'); msgNotifyBroadcast('new-msg', row.recipient_id); } else showToast('转发失败'); updateMsgBadge(); showMsgThread(); });
      showMsgThread();
      return;
    }
    setTimeout(() => inp.focus(), 100);
  }
  // 实时拉取该会话最新留言
  loadMessages(true).then(() => {
    if (msgThreadPeer && msgThreadPeer.id === peer.id && document.getElementById('msgBoardModal')) {
      showMsgThread();
      markThreadRead(peer.id);
    }
  });
}

async function markThreadRead(peerId) {
  if (!sb || !currentUser) return;
  const unread = msgCache.filter(m => m.recipient_id === currentUser.id && m.sender_id === peerId && !m.is_read);
  if (!unread.length) return;
  try {
    await sb.from('messages').update({ is_read: true }).in('id', unread.map(m => m.id));
    unread.forEach(m => m.is_read = true);
    updateMsgBadge();
    msgNotifyBroadcast('msg-read', peerId);
  } catch (e) { /* 静默 */ }
}

// ===== 留言消息操作菜单：复制 / 转发 / 删除（长按或右键气泡触发）=====
let msgActionMenuEl = null;
let msgForwardText = null;   // 转发草稿：选择收件人后自动填入输入框
let msgForwardFileMeta = null; // 转发文件消息：直接复制元数据发送
function hideMsgActionMenu() {
  if (msgActionMenuEl) { msgActionMenuEl.remove(); msgActionMenuEl = null; }
}
async function copyMsgText(text, msg) {
  if (msg) { const f = parseMsgFile(msg.content); if (f) text = f.name + ' ' + f.url; }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed; opacity:0; top:0; left:0;';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showToast('已复制到剪贴板');
  } catch (e) {
    window.prompt('复制下面的留言内容：', text);
  }
}
function forwardMsg(msg) {
  if (!msg) return;
  const f = parseMsgFile(msg.content);
  if (f) { msgForwardText = null; msgForwardFileMeta = f; }
  else { const sender = msg.sender_id === currentUser.id ? '我' : (msg.sender_email || '对方'); msgForwardText = '【转发自 ' + sender + '】' + (msg.content || ''); msgForwardFileMeta = null; }
  showToast('请选择转发对象');
  showMsgPicker();
}
function showMsgActionMenu(x, y, msgId) {
  hideMsgActionMenu();
  const msg = msgCache.find(m => String(m.id) === String(msgId));
  if (!msg) return;
  const menu = document.createElement('div');
  menu.style.cssText = 'position:fixed; z-index:100000; background:#fff; border-radius:12px; box-shadow:0 8px 30px rgba(0,0,0,0.20); padding:6px; min-width:150px; font-size:14px;';
  const mkItem = (icon, label, act, danger) => {
    const d = document.createElement('div');
    setIconLabel(d, icon, label);
    d.style.cssText = 'padding:10px 16px; border-radius:8px; cursor:pointer; color:' + (danger ? '#c0392b' : '#2c3550') + '; white-space:nowrap; font-weight:500;';
    d.onmouseenter = () => d.style.background = danger ? '#fdecea' : '#f0f3fa';
    d.onmouseleave = () => d.style.background = '';
    d.onclick = () => { hideMsgActionMenu(); act(); };
    return d;
  };
  menu.appendChild(mkItem('copy', '复制', () => copyMsgText(msg.content || '', msg)));
  menu.appendChild(mkItem('forward', '转发', () => forwardMsg(msg)));
  if (isSuperAdmin()) {
    menu.appendChild(mkItem('trash', '删除', () => deleteMsgById(msg.id), true));
  }
  document.body.appendChild(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(x, window.innerWidth - r.width - 10)) + 'px';
  menu.style.top = Math.max(8, Math.min(y, window.innerHeight - r.height - 10)) + 'px';
  msgActionMenuEl = menu;
  // 点击菜单外部关闭（忽略长按抬起瞬间的合成 click）
  let openedAt = Date.now();
  setTimeout(() => {
    document.addEventListener('click', function close(ev) {
      if (Date.now() - openedAt < 350) return;
      if (msgActionMenuEl && !msgActionMenuEl.contains(ev.target)) hideMsgActionMenu();
      document.removeEventListener('click', close);
    });
  }, 0);
}

// 删除单条留言（仅 22140 超级管理员：长按/右键气泡触发）
async function deleteMsgById(id) {
  if (!sb || !isSuperAdmin() || !id) return;
  if (!confirm('删除这条留言？双方界面都会同步消失')) return;
  const { error } = await sb.from('messages').delete().eq('id', id);
  if (error) { showToast('删除失败：' + error.message); return; }
  msgCache = msgCache.filter(m => m.id !== id);
  updateMsgBadge();
  if (msgThreadPeer) showMsgThread(); else showMsgList();
  showToast('已删除');
}

// 清空与当前会话对象的全部聊天（仅 22140 超级管理员）
async function clearThreadMsgs() {
  if (!sb || !isSuperAdmin() || !msgThreadPeer) return;
  if (!confirm('清空与 ' + msgThreadPeer.email + ' 的全部聊天记录？不可恢复！')) return;
  const ids = msgCache.filter(m => (m.sender_id === msgThreadPeer.id && m.recipient_id === currentUser.id) || (m.sender_id === currentUser.id && m.recipient_id === msgThreadPeer.id)).map(m => m.id);
  if (!ids.length) { showToast('暂无聊天记录'); return; }
  const { error } = await sb.from('messages').delete().in('id', ids);
  if (error) { showToast('清空失败：' + error.message); return; }
  msgCache = msgCache.filter(m => !ids.includes(m.id));
  updateMsgBadge();
  showMsgThread();
  showToast('已清空该会话');
}

// 清空我的全部聊天记录（仅 22140 超级管理员，双确认）
async function clearAllMyMsgs() {
  if (!sb || !isSuperAdmin()) return;
  if (!confirm('确定清空我的全部聊天记录？不可恢复！')) return;
  if (!confirm('再次确认：真的要清空全部聊天记录吗？')) return;
  const { error } = await sb.from('messages').delete().or('sender_id.eq.' + currentUser.id + ',recipient_id.eq.' + currentUser.id);
  if (error) { showToast('清空失败：' + error.message); return; }
  msgCache = msgCache.filter(m => m.sender_id !== currentUser.id && m.recipient_id !== currentUser.id);
  updateMsgBadge();
  showMsgList();
  showToast('已清空全部聊天记录');
}

// ===== 留言文件/图片发送与渲染 =====
const CHAT_BUCKET = 'chat_files';
function parseMsgFile(content) {
  if (typeof content !== 'string' || content.length < 10) return null;
  if (!content.startsWith('{')) return null;
  try { const o = JSON.parse(content); return (o && o.__file__) ? o : null; } catch { return null; }
}
function renderMsgBody(m, mine) {
  const f = parseMsgFile(m.content);
  if (f) {
    const fs = f.size > 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.round(f.size / 1024) + ' KB';
    const dlLabel = isIOSDevice() ? '打开' : '下载';
    const dlBtn = `<a href="${f.url}" target="_blank" rel="noopener" download="${escapeHtml(f.name)}" onclick="event.preventDefault(); downloadChatFile('${f.url}','${escapeHtml(f.name).replace(/'/g,"\\'")}'); return false;" style="display:inline-block; margin-top:4px; padding:4px 10px; background:${mine ? 'rgba(255,255,255,0.2)' : 'var(--cobalt-soft)'}; color:${mine ? 'inherit' : 'var(--cobalt)'}; border-radius:6px; font-size:12px; text-decoration:none;">${dlLabel}</a>`;
    if (f.isImage) {
      return `<img src="${f.url}" style="max-width:100%; max-height:200px; border-radius:8px; display:block; margin-bottom:4px; cursor:pointer;" onclick="window.open('${f.url}','_blank')" /><div style="font-size:11px; opacity:0.7;">${escapeHtml(f.name)} · ${fs}</div>${dlBtn}`;
    }
    const ic = uiIcon(f.mime && f.mime.includes('pdf') ? 'file' : 'attach');
    return `<div style="display:flex; align-items:center; gap:6px; padding:4px 0;"><span style="font-size:24px;">${ic}</span><div><div style="font-weight:600;">${escapeHtml(f.name)}</div><div style="font-size:11px; opacity:0.7;">${fs}</div></div></div>${dlBtn}`;
  }
  return escapeHtml(m.content || '');
}
function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
async function downloadChatFile(url, name) {
  // iOS/iPadOS Safari：图片直接打开；文档带下载进度，完成后用本地 blob 预览（Supabase 文件在海外，大 PDF 直开白屏等待体验差）
  const looksImg = /\.(jpe?g|png|gif|webp|heic|bmp)$/i.test(name || '');
  if (isIOSDevice()) {
    if (looksImg) {
      window.open(url, '_blank');
      showToast('图片已打开，长按图片选「存储图像」可存到相册');
      return;
    }
    // 文档：流式下载并显示进度，完成后用 blob 在 Safari 内预览
    try {
      showToast('正在加载 0%…');
      const resp = await fetch(url);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const total = +(resp.headers.get('content-length') || 0);
      const reader = resp.body.getReader();
      const chunks = [];
      let got = 0, lastPct = -1;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        if (total) {
          const pct = Math.floor(got / total * 100);
          if (pct >= lastPct + 10) {
            lastPct = pct;
            const mb = (got / 1048576).toFixed(1);
            const tmb = total ? (total / 1048576).toFixed(1) : mb;
            showToast(`下载中 ${pct}%（${mb}/${tmb}MB）`);
          }
        }
      }
      const blob = new Blob(chunks, { type: resp.headers.get('content-type') || 'application/pdf' });
      const bu = URL.createObjectURL(blob);
      window.open(bu, '_blank');
      showToast('文件已打开，点右上角分享可「存储到文件」');
      setTimeout(() => URL.revokeObjectURL(bu), 120000);
    } catch (e) {
      window.open(url, '_blank');
      showToast('文件已在新页面打开，加载需要一点时间');
    }
    return;
  }
  try {
    showToast('开始下载…');
    const resp = await fetch(url);
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    const blob = await resp.blob();
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u; a.download = name || 'download';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 5000);
  } catch (e) {
    window.open(url, '_blank');
  }
}
async function sendMsgFile(file) {
  if (!file || !msgThreadPeer || !currentUser) return;
  const btn = document.getElementById('msgSendBtn');
  const fbtn = document.getElementById('msgFileBtn');
  const MAX = 50 * 1024 * 1024;
  if (file.size > MAX) { showToast('文件不能超过 50MB'); return; }
  if (btn) { btn.disabled = true; btn.textContent = '上传中…'; }
  if (fbtn) fbtn.style.opacity = '0.5';
  try {
    const fid = 'chat-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
    const path = currentUser.id + '/' + fid;
    const { error: upErr } = await sb.storage.from(CHAT_BUCKET).upload(path, file, {
      contentType: file.type || 'application/octet-stream', upsert: true, cacheControl: '3600'
    });
    if (upErr) throw new Error(upErr.message);
    const { data: urlData } = sb.storage.from(CHAT_BUCKET).getPublicUrl(path);
    const url = urlData.publicUrl;
    const isImage = (file.type || '').startsWith('image/');
    const meta = JSON.stringify({ __file__: true, name: file.name, url, size: file.size, mime: file.type || '', isImage });
    const row = {
      sender_id: currentUser.id, sender_email: currentUser.email,
      recipient_id: msgThreadPeer.id, recipient_email: msgThreadPeer.email || '',
      content: meta
    };
    const tempId = 'local-' + Date.now();
    msgCache.push({ id: tempId, is_read: false, created_at: new Date().toISOString(), ...row });
    msgCache.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
    if (msgThreadPeer && document.getElementById('msgThreadView').style.display !== 'none') showMsgThread();
    const { error } = await sb.from('messages').insert(row);
    if (!error) { showToast('已发送'); msgNotifyBroadcast('new-msg', row.recipient_id); }
    else showToast('发送失败：' + error.message);
    updateMsgBadge();
    if (msgThreadPeer && document.getElementById('msgThreadView').style.display !== 'none') showMsgThread();
  } catch (e) {
    showToast('上传失败：' + (e.message || e));
  } finally {
    if (btn) { btn.disabled = false; setIconLabel(btn, 'mail', '发送'); }
    if (fbtn) fbtn.style.opacity = '1';
  }
}

async function sendMsg() {
  const inp = document.getElementById('msgReplyInput');
  const btn = document.getElementById('msgSendBtn');
  if (!inp || !msgThreadPeer) return;
  const content = inp.value.trim();
  if (!content) return;
  btn.disabled = true;
  btn.textContent = '发送中…';
  const row = {
    sender_id: currentUser.id, sender_email: currentUser.email,
    recipient_id: msgThreadPeer.id, recipient_email: msgThreadPeer.email || '',
    content
  };
  // ① 点下发送瞬间，先在本地显示气泡（完全不等网络）
  const tempId = 'local-' + Date.now();
  msgCache.push({ id: tempId, is_read: false, created_at: new Date().toISOString(), ...row });
  msgCache.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  inp.value = '';
  if (msgThreadPeer && document.getElementById('msgThreadView').style.display !== 'none') showMsgThread();
  try {
    // ② 后台写库（纯写入模式，不依赖服务器返回；本地气泡保留，由轮询自动对齐）
    const { error } = await sb.from('messages').insert(row);
    if (!error) {
      showToast('已发送');
      msgNotifyBroadcast('new-msg', row.recipient_id);
    } else {
      showToast('发送失败：' + error.message);
    }
    updateMsgBadge();
    if (msgThreadPeer && document.getElementById('msgThreadView').style.display !== 'none') showMsgThread();
  } catch (e) {
    showToast('发送异常：' + (e.message || e));
  } finally {
    btn.disabled = false;
    setIconLabel(btn, 'mail', '发送');
  }
}
// 回车发送（动态元素，用事件委托绑定一次）
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target && e.target.id === 'msgReplyInput') { e.preventDefault(); sendMsg(); }
});
document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'msgSendBtn') sendMsg();
});
document.addEventListener('change', (e) => {
  if (e.target && e.target.id === 'msgFileInput') {
    const f = e.target.files && e.target.files[0];
    if (f) sendMsgFile(f);
    e.target.value = '';
  }
});

/* ---------- 管理员：用户管理（独立弹窗，从「更多」菜单打开） ---------- */
async function showAdminUsersModal() {
  const old = document.getElementById('adminUsersModal');
  if (old) old.remove();
  const modal = document.createElement('div');
  modal.id = 'adminUsersModal';
  modal.className = 'modal-overlay active';
  modal.innerHTML = `
    <div class="modal modal-wide">
      <header class="modal-head">
        <h3>用户管理</h3>
        <button type="button" class="modal-close" id="adminUsersClose" aria-label="关闭" title="关闭">${uiIcon('close')}</button>
      </header>
      <div class="modal-body" id="adminUsersBody"></div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
  document.getElementById('adminUsersClose').onclick = () => modal.remove();
  const body = document.getElementById('adminUsersBody');
  body.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">加载中...</div>`;
  let users = [];
  try {
    const { data, error } = await sb.rpc('list_all_users');
    if (error) { body.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">加载失败：${escapeHtml(error.message)}<br><br>请先在 Supabase 执行 supabase_message_board.sql</div>`; return; }
    users = data || [];
  } catch (e) {
    body.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">加载失败</div>`;
    return;
  }
  body.innerHTML = `<div style="font-size:12px; color:#98a0b3; margin-bottom:10px;">共 ${users.length} 个注册账户</div>` + users.map(u => {
    const isMe = u.id === currentUser.id;
    return `
      <div style="display:flex; align-items:center; gap:10px; padding:12px; border:1px solid #eceef5; border-radius:12px; margin-bottom:8px; flex-wrap:wrap;">
        <div style="width:36px; height:36px; border-radius:50%; background:${isMe ? 'var(--signal)' : 'var(--accent)'}; color:${isMe ? '#fff' : 'var(--accent-ink)'}; display:flex; align-items:center; justify-content:center; font-size:15px; flex-shrink:0;">${uiIcon(isMe ? 'shield' : 'user')}</div>
        <div style="flex:1; min-width:140px;">
          <div style="font-size:14px; font-weight:600; color:var(--ink); word-break:break-all;">${escapeHtml(u.email || '')}${isMe ? '（我）' : ''}</div>
          <div style="font-size:11.5px; color:var(--muted); margin-top:2px;">注册于 ${u.created_at ? new Date(u.created_at).toLocaleDateString('zh-CN') : '—'}</div>
        </div>
        <button class="au-msg" data-uid="${u.id}" data-email="${escapeHtml(u.email || '')}" style="padding:7px 12px; border:none; background:var(--signal); color:#fff; border-radius:9px; font-size:12.5px; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-chat"></use></svg> 留言</button>
        <button class="au-tt" data-uid="${u.id}" data-email="${escapeHtml(u.email || '')}" style="padding:7px 12px; border:1px solid #dfe2eb; background:#fff; border-radius:9px; font-size:12.5px; cursor:pointer;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-book"></use></svg> 查看课表</button>
      </div>`;
  }).join('');
  body.querySelectorAll('.au-msg').forEach(el => {
    el.onclick = () => { modal.remove(); openMsgThread({ id: el.dataset.uid, email: el.dataset.email }); };
  });
  body.querySelectorAll('.au-tt').forEach(el => {
    el.onclick = () => adminViewUserTimetablesInModal({ id: el.dataset.uid, email: el.dataset.email }, body);
  });
}

async function adminViewUserTimetablesInModal(user, body) {
  body.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">加载课表中...</div>`;
  let tts = [];
  try {
    const { data, error } = await sb.from('timetables').select('id,name,data,saved_at,updated_at').eq('user_id', user.id).order('updated_at', { ascending: false });
    if (error) { body.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">读取失败：${escapeHtml(error.message)}</div>`; return; }
    tts = data || [];
  } catch (e) {
    body.innerHTML = `<div style="text-align:center; color:#e74c3c; font-size:13px; padding:24px;">读取失败</div>`;
    return;
  }
  if (tts.length === 0) { body.innerHTML = `<div style="text-align:center; color:#98a0b3; font-size:13px; padding:24px;">该账户暂无课表</div>`; return; }
  const renderTT = (tt) => {
    const courses = (tt.data && tt.data.courses) || [];
    const events = (tt.data && tt.data.events) || [];
    const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const dayCols = days.map((d, i) => {
      const list = courses.filter(c => Number(c.weekday) === i + 1).sort((a, b) => (a.start || '').localeCompare(b.start || ''));
      const items = list.map(c => `
        <div style="background:#eef0fb; border-left:3px solid #6a5acd; border-radius:6px; padding:5px 7px; margin-bottom:4px;">
          <div style="font-size:12px; font-weight:600; color:#2c3550; word-break:break-all;">${escapeHtml(c.name || '')}</div>
          <div style="font-size:11px; color:#7a8299; margin-top:1px;">${escapeHtml(c.start || '')}-${escapeHtml(c.end || '')}${c.location ? ' · ' + escapeHtml(c.location) : ''}</div>
        </div>`).join('');
      return `<div style="flex:1; min-width:86px;"><div style="font-size:12px; font-weight:700; color:#6a5acd; margin-bottom:5px;">${d}</div>${items || '<div style="font-size:11px; color:#c3c8d6;">—</div>'}</div>`;
    }).join('');
    const evList = events.length ? events.map(ev => `
      <div style="font-size:12px; color:#2c3550; padding:4px 0; border-bottom:1px dashed #eceef5;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-pin"></use></svg> ${escapeHtml(ev.name || ev.title || '')} ${ev.date ? '（' + escapeHtml(ev.date) + '）' : ''} ${ev.start ? escapeHtml(ev.start) : ''}</div>`).join('') : '';
    return `
      <div style="border:1px solid #eceef5; border-radius:12px; padding:12px; background:#fff; margin-bottom:12px;">
        <div style="font-size:14px; font-weight:700; color:#2c3550; margin-bottom:8px;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-book"></use></svg> ${escapeHtml(tt.name || '未命名课表')}</div>
        <div style="display:flex; gap:6px; overflow-x:auto; -webkit-overflow-scrolling:touch;">${dayCols}</div>
        ${evList ? `<div style="margin-top:10px;"><div style="font-size:12px; font-weight:700; color:#e8871e; margin-bottom:3px;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-calendar"></use></svg> 考试 / 事项</div>${evList}</div>` : ''}
      </div>`;
  };
  body.innerHTML = tts.map(renderTT).join('');
}

/* ================================================================
   开屏动画隐藏（三重保险：DOMContentLoaded / load / 兜底超时）
================================================================ */
function hideSplash() {
  const splash = document.getElementById('splashScreen');
  if (splash) {
    splash.classList.add('hide');
    setTimeout(() => splash.remove(), 700);
  }
}
// 1) DOM 就绪即隐藏（不等图片等资源加载）
if (document.readyState !== 'loading') {
  setTimeout(hideSplash, 800);
} else {
  document.addEventListener('DOMContentLoaded', () => setTimeout(hideSplash, 800));
}
// 2) load 事件后再隐藏一次（兜底）
window.addEventListener('load', () => setTimeout(hideSplash, 1200));
// 3) 绝对兜底：3 秒后强制移除，无论任何情况
setTimeout(() => {
  const s = document.getElementById('splashScreen');
  if (s) s.remove();
}, 3000);

/* ================================================================
   应用内版本检查与更新
================================================================ */
function compareVersion(v1, v2) {
  const a = v1.split('.').map(Number);
  const b = v2.split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

function showUpdateDialog(remote) {
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.55);z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;';
  const dialog = document.createElement('div');
  dialog.style.cssText = 'background:#fff;border-radius:16px;padding:24px;max-width:360px;width:100%;box-shadow:0 10px 40px rgba(0,0,0,0.2);';
  const logHtml = (remote.updateLog || '').split('\n').map(l => `<li>${escapeHtml(l)}</li>`).join('');
  dialog.innerHTML = `
    <h3 style="margin:0 0 12px;color:#4f2e7e;font-size:18px;"><svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-history"></use></svg> 发现新版本 v${remote.version}</h3>
    <p style="color:#7f8c8d;font-size:13px;margin:0 0 14px;">当前版本 v${APP_VERSION}</p>
    <div style="background:#f5f7fa;border-radius:10px;padding:12px;margin-bottom:18px;max-height:160px;overflow-y:auto;">
      <div style="font-size:12px;color:#95a5a6;margin-bottom:6px;">更新内容：</div>
      <ul style="margin:0;padding-left:20px;font-size:13px;color:#2c3e50;line-height:1.8;">${logHtml || '<li>性能优化与 bug 修复</li>'}</ul>
    </div>
    <div style="display:flex;gap:10px;">
      <button id="updLater" style="flex:1;padding:11px;border:1px solid #e0e0e0;background:#fff;border-radius:10px;font-size:14px;color:#7f8c8d;cursor:pointer;">稍后</button>
      <button id="updNow" style="flex:1.2;padding:11px;border:none;background:var(--signal);color:#fff;border-radius:10px;font-size:14px;font-weight:600;cursor:pointer;">立即更新</button>
    </div>
  `;
  overlay.appendChild(dialog);
  document.body.appendChild(overlay);
  dialog.querySelector('#updLater').onclick = () => overlay.remove();
  dialog.querySelector('#updNow').onclick = () => {
    // Android 独立模式（APK/桌面图标）→ 跳 APK 下载；其余（网页 / iOS PWA）→ 清缓存刷新
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
                         (navigator.standalone === true);
    if (isStandalone && /Android/.test(navigator.userAgent)) {
      window.location.href = remote.downloadUrl;
    } else {
      applyWebUpdate();
    }
  };
}

// 清除所有 SW 缓存并强制刷新（网页 / iOS PWA 的更新方式）
async function applyWebUpdate() {
  try {
    if (window.caches) {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => /^calendar-(?:planner-)?v\d+$/.test(k)).map(k => caches.delete(k)));
    }
    if (navigator.serviceWorker && navigator.serviceWorker.controller) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) { try { await reg.update(); } catch (e) {} }
    }
  } catch (e) {}
  location.reload();
}

// 手动检查更新（更新日志弹窗按钮）：发现新版本直接自动更新
async function manualCheckUpdate(btn) {
  const oldLabel = btn.textContent.trim();
  btn.disabled = true; btn.textContent = '检查中';
  try {
    const res = await fetch(VERSION_CHECK_URL + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const remote = await res.json();
    const hasNew = remote.versionCode > APP_VERSION_CODE ||
                   (remote.version && compareVersion(remote.version, APP_VERSION) > 0);
    if (hasNew) {
      btn.textContent = '发现新版本 v' + remote.version + '，正在更新…';
      applyWebUpdate();
      return;
    }
    showToast('已是最新版本 v' + APP_VERSION);
  } catch (e) {
    showToast('检查失败，请检查网络');
  }
  btn.disabled = false; setIconLabel(btn, 'refresh', oldLabel);
}

async function checkForUpdate() {
  try {
    const res = await fetch(VERSION_CHECK_URL + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return;
    const remote = await res.json();
    if (remote.versionCode > APP_VERSION_CODE ||
        (remote.version && compareVersion(remote.version, APP_VERSION) > 0)) {
      showUpdateDialog(remote);
    }
  } catch (e) { /* 离线或网络错误时静默 */ }
}

// 启动 2 秒后检查更新
setTimeout(checkForUpdate, 2000);

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      // 检测到新版本时提示刷新
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateDialog({ version: APP_VERSION, updateLog: '页面已更新，点击刷新生效', downloadUrl: window.location.href });
          }
        });
      });
    }).catch(() => {});
  });
}
