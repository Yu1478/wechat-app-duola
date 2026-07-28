// 云函数：管理员账号登录、会话校验与退出
const crypto = require('crypto')
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const SESSION_TTL = 8 * 60 * 60 * 1000

const CONTENT_MANAGER_PERMISSIONS = {
  poemCreate: true,
  poemEdit: true,
  poemDelete: true,
  artworkCreate: true,
  artworkEdit: true,
  artworkDelete: true,
  columnManage: true,
  imageReview: true,
  statsReset: true,
  manageAdmins: false
}

function normalizePermissions(value) {
  const source = value && typeof value === 'object' ? value : CONTENT_MANAGER_PERMISSIONS
  return Object.keys(CONTENT_MANAGER_PERMISSIONS).reduce((result, key) => {
    result[key] = !!source[key]
    return result
  }, {})
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex')
}

function createPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  return {
    passwordSalt: salt,
    passwordHash: crypto.scryptSync(String(password), salt, 64).toString('hex')
  }
}

function verifyPassword(admin, password) {
  if (admin.passwordHash && admin.passwordSalt) {
    const expected = Buffer.from(admin.passwordHash, 'hex')
    const actual = crypto.scryptSync(String(password), admin.passwordSalt, expected.length)
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  }
  return typeof admin.password === 'string' && admin.password === password
}

async function ensureCollection(name) {
  try {
    await db.collection(name).limit(1).get()
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (!/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) throw err
    await db.createCollection(name).catch(createErr => {
      const createMessage = String(createErr && (createErr.errMsg || createErr.message || createErr))
      if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMessage)) throw createErr
    })
  }
}

function sessionPayload(admin) {
  return {
    adminId: admin._id,
    username: admin.username || admin.name || '',
    name: admin.name || admin.username || '管理员',
    role: admin.role || 'admin',
    permissions: normalizePermissions(admin.permissions)
  }
}

async function findSession(token) {
  if (!token) return null
  const res = await db.collection('adminSessions')
    .where({ tokenHash: hashToken(token) })
    .limit(1)
    .get()
    .catch(() => ({ data: [] }))
  return res.data && res.data[0]
}

exports.main = async (event) => {
  const action = event.action || 'login'
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID || ''

  try {
    await ensureCollection('adminSessions')

    if (action === 'session') {
      const session = await findSession(String(event.adminToken || '').trim())
      if (!session || Number(session.expiresAt || 0) <= Date.now()) {
        return { success: false, code: 'AUTH_REQUIRED', message: '登录已过期，请重新登录' }
      }
      if (session.openid && openid && session.openid !== openid) {
        return { success: false, code: 'AUTH_REQUIRED', message: '登录状态无效' }
      }
      const adminRes = await db.collection('admins').doc(session.adminId).get().catch(() => ({ data: null }))
      if (!adminRes.data || adminRes.data.disabled) {
        return { success: false, code: 'AUTH_REQUIRED', message: '管理员账号不可用' }
      }
      return { success: true, ...sessionPayload(adminRes.data), expiresAt: session.expiresAt }
    }

    if (action === 'logout') {
      const session = await findSession(String(event.adminToken || '').trim())
      if (session && (!session.openid || !openid || session.openid === openid)) {
        await db.collection('adminSessions').doc(session._id).remove().catch(() => {})
      }
      return { success: true }
    }

    const username = String(event.username || '').trim()
    const password = String(event.password || '')
    if (!username || !password) {
      return { success: false, message: '请输入账号和密码' }
    }

    let res = await db.collection('admins').where({ username }).limit(1).get()
    if (!res.data.length) {
      // 兼容旧数据：首次登录时可直接使用原管理员名称作为账号。
      res = await db.collection('admins').where({ name: username }).limit(1).get()
    }
    if (!res.data.length && username === 'admin') {
      // 历史版本只有密码时，允许唯一超级管理员用 admin 完成首次迁移。
      res = await db.collection('admins').where({ role: 'super_admin' }).limit(1).get()
    }
    const admin = res.data && res.data[0]
    if (!admin || admin.disabled || !verifyPassword(admin, password)) {
      return { success: false, message: '账号或密码错误' }
    }

    const permissions = normalizePermissions(admin.permissions)
    const migrate = { permissions, username: admin.username || username, password: _.remove() }
    if (!admin.passwordHash || !admin.passwordSalt) {
      Object.assign(migrate, createPassword(password))
    }
    await db.collection('admins').doc(admin._id).update({ data: migrate })
    Object.assign(admin, migrate)

    const token = crypto.randomBytes(32).toString('hex')
    const now = Date.now()
    const expiresAt = now + SESSION_TTL
    await db.collection('adminSessions').add({
      data: {
        adminId: admin._id,
        tokenHash: hashToken(token),
        openid,
        createdAt: now,
        expiresAt
      }
    })

    return { success: true, token, expiresAt, ...sessionPayload(admin) }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
