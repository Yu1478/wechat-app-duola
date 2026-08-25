// 云函数：分类管理
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const { requireAdmin } = require('./adminAuth')

exports.main = async (event, context) => {
  const { action, name, categoryId } = event

  try {
    await requireAdmin(event, action === 'delete' ? 'poemDelete' : 'poemEdit')

    if (action === 'list') {
      const res = await db.collection('categories')
        .orderBy('createTime', 'desc')
        .get()
      return { data: res.data }
    }

    if (action === 'add' && name) {
      const now = new Date()
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
      await db.collection('categories').add({
        data: { name, createTime: timeStr }
      })
      return { success: true }
    }

    if (action === 'delete' && categoryId) {
      await db.collection('categories').doc(categoryId).remove()
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
