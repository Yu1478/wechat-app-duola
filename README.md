# 朵腊有棵树

三岔河镇朵腊河底寄宿制学校学生诗歌展示微信小程序。

## 功能

- **首页**：诗歌之星领奖台（点赞 TOP3）、主题分类浏览、最新发布列表
- **诗歌海滩**：按主题筛选、最新/最热排序、上拉加载
- **诗歌详情**：正文展示、点赞、评论（需审核）、朗读录音、背景图上传、分享
- **个人中心**：游客身份、修改昵称、管理员入口
- **绘画花园**：专栏浏览、题目/作者搜索、作品缩略图与详情预览
- **管理后台**：诗歌和绘画 CRUD、同作者绘画批量导入、数据统计、分级权限与权限审批

## 技术栈

- 微信小程序 + 云开发
- 12 个云函数、4 个云数据库集合
- 本地数据兜底（无云环境可预览）

## 数据

收录 152 首学生原创诗歌，按主题分类：自然、成长、书与学习、生活、想象。

## 快速开始

1. 微信开发者工具导入项目
2. 开通云开发环境
3. 部署云函数（右键 cloudfunctions 下各文件夹 → 上传并部署）
4. 导入 CSV 数据（scripts/ 下的 poems-full.csv、admins-import.csv、categories-import.csv）
5. 预览

## 云函数

| 函数 | 用途 |
|------|------|
| adminVerify | 管理员账号登录与会话校验 |
| getPoems | 获取诗歌列表（支持相关性搜索） |
| getPoemDetail | 获取诗歌详情 |
| likePoem | 点赞/取消 |
| addComment | 提交评论 |
| getComments | 获取已审核评论 |
| managePoem | 诗歌管理 |
| manageComment | 评论审核 |
| manageCategory | 分类管理 |
| manageAdmin | 管理员、权限和权限申请管理 |
| manageArtwork | 绘画作品和专栏管理 |
| getArtworks | 绘画列表、搜索和互动 |
| getStats | 数据统计 |
| batchImport | 批量导入 |
| clearPoems | 清空诗歌数据 |

## License

MIT
