// 云函数：管理员管理（仅超级管理员可用）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { action, adminId, password, name, role } = event

  try {
    if (action === 'list') {
      const res = await db.collection('admins').orderBy('createdAt', 'desc').get()
      return { data: res.data.map(a => ({ _id: a._id, name: a.name, role: a.role, createdAt: a.createdAt })) }
    }

    if (action === 'add' && password) {
      const now = new Date()
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`
      await db.collection('admins').add({
        data: {
          name: name || '管理员',
          password,
          role: role || 'admin',
          createdAt: timeStr
        }
      })
      return { success: true }
    }

    if (action === 'update' && adminId) {
      const updateData = {}
      if (name) updateData.name = name
      if (password) updateData.password = password
      if (role) updateData.role = role
      await db.collection('admins').doc(adminId).update({ data: updateData })
      return { success: true }
    }

    if (action === 'delete' && adminId) {
      // 不能删除自己
      const admin = await db.collection('admins').doc(adminId).get()
      if (admin.data && admin.data.role === 'super_admin') {
        return { success: false, message: '不能删除超级管理员' }
      }
      await db.collection('admins').doc(adminId).remove()
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    return { success: false, message: err.message }
  }
}
