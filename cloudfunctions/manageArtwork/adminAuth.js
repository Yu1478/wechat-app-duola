const crypto = require('crypto')
const cloud = require('wx-server-sdk')

const CONTENT_MANAGER_PERMISSIONS = {
  poemCreate: true,
  poemEdit: true,
  poemDelete: true,
  artworkCreate: true,
  artworkEdit: true,
  artworkDelete: true,
  columnManage: true,
  imageReview: true,
  letterReview: true,
  statsReset: true,
  manageAdmins: false
}

function normalizePermissions(value, legacyFull = true) {
  const source = value && typeof value === 'object'
    ? value
    : (legacyFull ? CONTENT_MANAGER_PERMISSIONS : {})
  return Object.keys(CONTENT_MANAGER_PERMISSIONS).reduce((result, key) => {
    result[key] = !!source[key]
    return result
  }, {})
}

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

async function requireAdmin(event, permission) {
  const db = cloud.database()
  const token = String(event && event.adminToken || '').trim()
  if (!token) throw new Error('AUTH_REQUIRED: 请重新登录管理后台')

  const sessions = await db.collection('adminSessions')
    .where({ tokenHash: tokenHash(token) })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }))
  const session = sessions.data && sessions.data[0]
  if (!session || Number(session.expiresAt || 0) <= Date.now()) {
    throw new Error('AUTH_REQUIRED: 登录已过期，请重新登录')
  }

  const openid = cloud.getWXContext().OPENID
  if (session.openid && openid && session.openid !== openid) {
    throw new Error('AUTH_REQUIRED: 登录状态无效')
  }

  const adminRes = await db.collection('admins').doc(session.adminId).get().catch(() => ({ data: null }))
  const admin = adminRes.data
  if (!admin || admin.disabled) throw new Error('AUTH_REQUIRED: 管理员账号不可用')

  const permissions = normalizePermissions(admin.permissions)
  if (permission && admin.role !== 'super_admin' && !permissions[permission]) {
    throw new Error('PERMISSION_DENIED: 当前账号没有此操作权限')
  }
  return { admin, permissions, session }
}

module.exports = { CONTENT_MANAGER_PERMISSIONS, normalizePermissions, requireAdmin }
