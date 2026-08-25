# 云开发初始化

## 数据库集合

首次部署时需要在云开发控制台创建：

- `poems`
- `comments`
- `recordings`
- `admins`
- `categories`
- `artworks`
- `artworkColumns`

`adminSessions` 和 `adminPermissionRequests` 会由云函数首次运行时自动创建；也可以提前手动创建。

## 首个超级管理员

在 `admins` 集合中添加一条初始化记录：

```json
{
  "username": "admin",
  "name": "超级管理员",
  "password": "replace-before-use",
  "role": "super_admin"
}
```

首次使用账号和密码登录后，`adminVerify` 会把旧的明文密码自动迁移为带随机盐的密码哈希，并补全默认权限。历史数据没有 `username` 时，可使用原管理员名称登录；唯一超级管理员也可使用账号 `admin` 完成首次迁移。

## 部署

修改管理功能后，需要重新上传并部署这些云函数：

- `adminVerify`
- `manageAdmin`
- `manageArtwork`
- `managePoem`
- `manageCategory`
- `manageComment`
- `batchImport`
- `clearPoems`
- `getArtworks`

管理类云函数现在要求有效的管理员会话，并在服务端校验具体操作权限。不要只部署前端页面而遗漏云函数。
