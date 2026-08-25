# 小程序后台安全审计报告

审计日期：2026-08-07
范围：本地 `version-1.3` 分支的小程序前端和全部云函数源码。未调用线上云函数、未访问云数据库、未修改任何业务代码或数据。

## 摘要

未在已审计源码中发现 `eval`、系统命令执行、隐藏超级管理员、硬编码会话令牌或可疑外联控制逻辑等典型后门。管理类写接口总体使用了服务端会话令牌、过期时间、微信 OpenID 绑定和权限校验。

不过，当前后台不宜直接视为安全：公开云函数存在未授权读取和写入分支，登录与互动接口缺少速率限制，且管理员导入资料被 Git 跟踪。这些问题可导致未发布内容泄露、专栏数据被普通用户改动、刷赞/灌水，以及管理员账号失陷风险。

## 高危

### SEC-01：管理员账号资料被提交到 Git 仓库

**证据**

- `scripts/admins-import.csv:1` 至 `scripts/admins-import.csv:3` 包含管理员导入字段及账号密码资料。
- `git ls-files` 显示该文件已被 Git 跟踪。
- `.gitignore:1` 至 `.gitignore:5` 未忽略该 CSV 或数据库导出文件。
- 本地还存在 `scripts/database_export-QJyUgXq42isn.json` 管理员数据库导出；该文件当前未跟踪，但包含口令校验材料，不应随项目分发或提交。

**影响**

任何取得仓库、压缩包或 Git 历史的人都可能据此尝试登录后台；即使后续删除当前文件，历史提交仍可能保留敏感资料。

**修复建议**

1. 立即轮换所有管理员密码，并删除现有会话记录，使旧令牌失效。
2. 将管理员初始账号改为云控制台或受保护的部署步骤创建，禁止通过项目文件分发真实口令。
3. 删除仓库中的敏感导入文件，并按实际需要清理 Git 历史中的对应对象。
4. 在 `.gitignore` 中至少加入 `scripts/admins-import.csv`、`scripts/database_export-*.json`；在团队交付说明中明确禁止提交数据库导出。

## 高危

### SEC-02：`getPoems` 的 `all` 操作未鉴权，返回完整诗歌文档

**证据**

- `cloudfunctions/getPoems/index.js:121` 至 `cloudfunctions/getPoems/index.js:129` 对 `action === 'all'` 直接读取全部诗歌并用展开运算符返回完整文档。
- 此分支未校验管理员令牌、权限或 OpenID；普通用户可直接构造云函数调用。
- 正常公开列表仅在 `cloudfunctions/getPoems/index.js:203` 至 `cloudfunctions/getPoems/index.js:235` 过滤已发布状态并做字段白名单，说明 `all` 实际属于后台专用能力。

**影响**

可泄露草稿、待审核背景图、作者资料及未来新增的内部字段；数据量增长后还会造成不必要的数据库读取消耗。

**修复建议**

将 `all` 移到管理云函数，或在该分支开头执行 `requireAdmin(event, 'poemEdit')`。后台列表应显式选择必要字段，避免返回整个数据库文档。

### SEC-03：公开“专栏查询”会创建、迁移和修改数据库内容

**证据**

- `cloudfunctions/getPoems/index.js:132` 至 `cloudfunctions/getPoems/index.js:195` 的 `columns` 分支没有管理员鉴权。
- `cloudfunctions/getPoems/index.js:152` 至 `cloudfunctions/getPoems/index.js:154` 可创建 `poemColumns` 文档。
- `cloudfunctions/getPoems/index.js:161` 至 `cloudfunctions/getPoems/index.js:177` 会把诗歌迁移到默认专栏并更新专栏计数。

**影响**

任意普通用户只需打开或重复调用专栏页面，就可能触发生产数据写入和分类迁移；这既是越权写入，也是可被滥用的资源消耗入口。

**修复建议**

公开查询必须保持只读。将“创建待分类专栏”和“迁移未分类诗歌”抽离到后台一次性维护操作，并以管理员权限保护；公开 `columns` 分支只读取、过滤并返回发布状态的专栏。

## 中危

### SEC-04：诗歌详情接口未过滤草稿状态且返回完整文档

**证据**

- `cloudfunctions/getPoemDetail/index.js:5` 至 `cloudfunctions/getPoemDetail/index.js:10` 按任意 `poemId` 返回原始文档。
- 相比之下，绘画详情在 `cloudfunctions/getArtworkDetail/index.js:9` 至 `cloudfunctions/getArtworkDetail/index.js:12` 已拒绝非 `published` 文档。

**影响**

知道或获得诗歌文档 ID 的调用者可读取草稿和待审字段，形成与 SEC-02 独立的数据泄露路径。

**修复建议**

与绘画详情保持一致：公开调用仅允许 `published`；后台详情另设管理员鉴权分支，并对返回字段做白名单。

### SEC-05：登录、点赞、浏览、评论和朗读上传接口缺少服务端限流与输入上限

**证据**

- `cloudfunctions/adminVerify/index.js:116` 至 `cloudfunctions/adminVerify/index.js:155` 在执行口令派生和创建会话前没有失败次数、冷却时间或长度限制。
- `cloudfunctions/likePoem/index.js:7` 至 `cloudfunctions/likePoem/index.js:23` 可反复改变点赞数，未记录用户是否已点赞。
- `cloudfunctions/getArtworks/index.js:111` 至 `cloudfunctions/getArtworks/index.js:123` 同时公开浏览量与点赞写入。
- `cloudfunctions/addComment/index.js:7` 至 `cloudfunctions/addComment/index.js:29` 直接发布评论，未限制昵称或正文长度，也没有频率控制。
- `cloudfunctions/addRecording/index.js:28` 至 `cloudfunctions/addRecording/index.js:57` 自动发布录音，未限制时长、文件归属或提交频率。

**影响**

攻击者可暴力尝试后台口令、消耗 `scrypt` 计算资源、刷互动数，或灌入超长/大量不当内容和录音记录。

**修复建议**

1. 对登录按 OpenID 与账号名记录失败次数，例如 15 分钟内最多 5 次；在调用 `scryptSync` 前限制用户名和密码长度。
2. 给点赞、浏览、评论、录音建立按 OpenID 和资源 ID 的服务端去重/限流记录，使用原子操作或事务。
3. 限制评论、昵称、录音时长和上传频率；接入内容安全审核，至少改为待审状态后由后台发布。
4. 校验提交的文件 ID 确属当前 OpenID 上传，并限制允许的文件类型和大小。

### SEC-06：公开统计接口暴露后台待审数量

**证据**

- `cloudfunctions/getStats/index.js:6` 至 `cloudfunctions/getStats/index.js:38` 无鉴权返回总量、浏览/点赞总数、年级统计和 `pendingImages`。
- `cloudfunctions/getStats/index.js:29` 至 `cloudfunctions/getStats/index.js:30` 计算待审背景图片数量。

**影响**

公开用户可获知后台运营状态。风险低于内容泄露，但“待审数量”没有面向公众的业务必要性。

**修复建议**

公开首页只返回确有展示需求的聚合数字；待审数量移至经 `imageReview` 权限保护的后台接口。

## 低危和配置核查

### SEC-07：管理会话令牌存放在本地持久化存储

**证据**

- `pages/admin/login.js:42` 至 `pages/admin/login.js:47` 将令牌、角色和权限写入本地存储。
- `pages/admin/admin.js:150` 至 `pages/admin/admin.js:170` 会在管理页加载时向服务端重新校验会话；云函数也会校验令牌哈希、过期时间与 OpenID，故未发现单纯修改本地角色可提权的证据。

**影响与建议**

令牌在被调试、设备失窃或本地数据泄露时可能被提取。现有服务端绑定已降低风险；仍建议缩短 8 小时会话、登出/鉴权失败时始终清理本地令牌，并在高风险管理操作前重验会话。

### SEC-08：未发现云数据库安全规则定义，需要在云控制台确认

**证据**

- 项目中未包含云数据库安全规则文件。
- `utils/cloud.js:25` 至 `utils/cloud.js:83` 保留了前端直连数据库的通用读写封装，当前未发现业务页面调用它。

**建议**

在微信云开发控制台逐集合确认规则：`admins`、`adminSessions`、`adminPermissionRequests`、`poems`、`artworks`、`comments`、`recordings` 等均应拒绝客户端直接读写，所有敏感操作仅允许云函数通过服务端鉴权执行。此项因未读取线上控制台配置，结论为待核实。

## 后门检查结论

已对前端与云函数 JavaScript 中的动态执行、子进程、网络模块引用、管理会话逻辑和管理员操作入口进行了静态检查。未发现典型后门或未鉴权的管理员写接口。以上结论仅覆盖本地源码，不包含微信云开发控制台中的数据库规则、云存储权限、已部署云函数版本、Git 历史之外的构建产物和第三方平台配置。

## 建议处置顺序

1. 立即处理 SEC-01 并轮换管理员凭据。
2. 修复 SEC-02、SEC-03、SEC-04，封住公开数据泄露与越权写入。
3. 实施 SEC-05 的限流、去重、审核与输入验证。
4. 在云控制台核验 SEC-08，随后做一次真实环境的最小权限验证。
