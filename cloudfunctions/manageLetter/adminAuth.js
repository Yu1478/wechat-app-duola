const crypto = require('crypto')
const cloud = require('wx-server-sdk')

function tokenHash(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

async function requireLetterReviewer(event) {
  const db = cloud.database()
  const token = String(event && event.adminToken || '').trim()
  if (!token) throw new Error('AUTH_REQUIRED: 请重新登录管理后台')
  const sessionRes = await db.collection('adminSessions').where({ tokenHash: tokenHash(token) }).limit(1).get().catch(() => ({ data: [] }))
  const session = sessionRes.data && sessionRes.data[0]
  if (!session || Number(session.expiresAt || 0) <= Date.now()) throw new Error('AUTH_REQUIRED: 登录已过期，请重新登录')
  const openid = cloud.getWXContext().OPENID || ''
  if (session.openid && openid && session.openid !== openid) throw new Error('AUTH_REQUIRED: 登录状态无效')
  const adminRes = await db.collection('admins').doc(session.adminId).get().catch(() => ({ data: null }))
  const admin = adminRes.data
  if (!admin || admin.disabled) throw new Error('AUTH_REQUIRED: 管理员账号不可用')
  return { admin, session }
}

module.exports = { requireLetterReviewer }
