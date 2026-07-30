// 云函数：管理员、权限与权限申请管理
const crypto = require('crypto')
const cloud = require('wx-server-sdk')
const { CONTENT_MANAGER_PERMISSIONS, normalizePermissions, requireAdmin } = require('./adminAuth')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const PERMISSION_KEYS = Object.keys(CONTENT_MANAGER_PERMISSIONS)

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function createPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  return {
    passwordSalt: salt,
    passwordHash: crypto.scryptSync(String(password), salt, 64).toString('hex')
  }
}

function sanitizePermissions(value) {
  const source = value && typeof value === 'object' ? value : {}
  return PERMISSION_KEYS.reduce((result, key) => {
    result[key] = !!source[key]
    return result
  }, {})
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

async function usernameExists(username, excludedId) {
  const [byUsername, byLegacyName] = await Promise.all([
    db.collection('admins').where({ username }).limit(2).get(),
    db.collection('admins').where({ name: username }).limit(2).get()
  ])
  return [...(byUsername.data || []), ...(byLegacyName.data || [])]
    .some(item => item._id !== excludedId)
}

function publicAdmin(admin) {
  return {
    _id: admin._id,
    username: admin.username || admin.name || '',
    name: admin.name || admin.username || '管理员',
    role: admin.role || 'admin',
    permissions: normalizePermissions(admin.permissions),
    createdAt: admin.createdAt || ''
  }
}

function assertCanManageTarget(actor, actorPermissions, target) {
  if (!target) throw new Error('管理员不存在')
  if (actor.role === 'super_admin') return
  if (!actorPermissions.manageAdmins) throw new Error('PERMISSION_DENIED: 没有管理员管理权限')
  const targetPermissions = normalizePermissions(target.permissions)
  if (target.role === 'super_admin' || targetPermissions.manageAdmins) {
    throw new Error('PERMISSION_DENIED: 该账号只能由超级管理员管理')
  }
  if (target._id === actor._id) throw new Error('不能通过管理员列表修改自己的权限')
}

exports.main = async (event) => {
  const { action, adminId, username, password, name, permissions, permission, reason, requestId, decision } = event

  try {
    await ensureCollection('adminPermissionRequests')
    const auth = await requireAdmin(event)
    const actor = auth.admin
    const actorPermissions = auth.permissions

    if (action === 'requestPermission') {
      if (actor.role === 'super_admin') return { success: false, message: '超级管理员无需申请权限' }
      if (!PERMISSION_KEYS.includes(permission)) return { success: false, message: '未知权限' }
      if (actorPermissions[permission]) return { success: false, message: '当前账号已拥有该权限' }
      const pending = await db.collection('adminPermissionRequests').where({
        adminId: actor._id,
        permission,
        status: 'pending'
      }).limit(1).get()
      if ((pending.data || []).length) return { success: false, message: '该权限已在申请中' }
      await db.collection('adminPermissionRequests').add({
        data: {
          adminId: actor._id,
          adminName: actor.name || actor.username || '管理员',
          username: actor.username || actor.name || '',
          permission,
          reason: String(reason || '').trim(),
          status: 'pending',
          createTime: formatTime(),
          updateTime: formatTime()
        }
      })
      return { success: true }
    }

    if (action === 'listRequests') {
      if (actor.role !== 'super_admin') throw new Error('PERMISSION_DENIED: 仅超级管理员可审批权限')
      const res = await db.collection('adminPermissionRequests')
        .where({ status: 'pending' })
        .limit(100)
        .get()
      const data = (res.data || []).sort((a, b) => String(b.createTime || '').localeCompare(String(a.createTime || '')))
      return { success: true, data }
    }

    if (action === 'reviewRequest') {
      if (actor.role !== 'super_admin') throw new Error('PERMISSION_DENIED: 仅超级管理员可审批权限')
      const requestRes = await db.collection('adminPermissionRequests').doc(requestId).get().catch(() => ({ data: null }))
      const request = requestRes.data
      if (!request || request.status !== 'pending') return { success: false, message: '申请不存在或已处理' }
      if (decision === 'approve') {
        const targetRes = await db.collection('admins').doc(request.adminId).get().catch(() => ({ data: null }))
        if (!targetRes.data) return { success: false, message: '申请账号不存在' }
        const nextPermissions = normalizePermissions(targetRes.data.permissions)
        nextPermissions[request.permission] = true
        await db.collection('admins').doc(request.adminId).update({ data: { permissions: nextPermissions } })
      }
      await db.collection('adminPermissionRequests').doc(requestId).update({
        data: {
          status: decision === 'approve' ? 'approved' : 'rejected',
          reviewerId: actor._id,
          reviewerName: actor.name || '超级管理员',
          updateTime: formatTime()
        }
      })
      return { success: true }
    }

    await requireAdmin(event, 'manageAdmins')

    if (action === 'list') {
      const res = await db.collection('admins').orderBy('createdAt', 'desc').limit(200).get()
      return { success: true, data: (res.data || []).map(publicAdmin) }
    }

    if (action === 'add') {
      const account = String(username || '').trim()
      const displayName = String(name || '').trim()
      if (!account || !displayName || !password) return { success: false, message: '请填写账号、名称和密码' }
      if (await usernameExists(account)) return { success: false, message: '管理员账号已存在' }
      const nextPermissions = sanitizePermissions(permissions)
      if (actor.role !== 'super_admin') nextPermissions.manageAdmins = false
      const now = formatTime()
      await db.collection('admins').add({
        data: {
          username: account,
          name: displayName,
          ...createPassword(password),
          role: 'admin',
          permissions: nextPermissions,
          createdAt: now,
          updatedAt: now
        }
      })
      return { success: true }
    }

    if (action === 'update' && adminId) {
      const targetRes = await db.collection('admins').doc(adminId).get().catch(() => ({ data: null }))
      const target = targetRes.data
      assertCanManageTarget(actor, actorPermissions, target)
      const updateData = { updatedAt: formatTime() }
      const account = username === undefined ? target.username : String(username || '').trim()
      if (!account) return { success: false, message: '账号不能为空' }
      if (await usernameExists(account, adminId)) return { success: false, message: '管理员账号已存在' }
      updateData.username = account
      if (name !== undefined) updateData.name = String(name || '').trim() || account
      if (permissions !== undefined && target.role !== 'super_admin') {
        updateData.permissions = sanitizePermissions(permissions)
        if (actor.role !== 'super_admin') updateData.permissions.manageAdmins = false
      }
      if (password) Object.assign(updateData, createPassword(password), { password: _.remove() })
      await db.collection('admins').doc(adminId).update({ data: updateData })
      if (password) await db.collection('adminSessions').where({ adminId }).remove().catch(() => {})
      return { success: true }
    }

    if (action === 'delete' && adminId) {
      const targetRes = await db.collection('admins').doc(adminId).get().catch(() => ({ data: null }))
      const target = targetRes.data
      assertCanManageTarget(actor, actorPermissions, target)
      if (target.role === 'super_admin') return { success: false, message: '不能删除超级管理员' }
      await db.collection('admins').doc(adminId).remove()
      await db.collection('adminSessions').where({ adminId }).remove().catch(() => {})
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
