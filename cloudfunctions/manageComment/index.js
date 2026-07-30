// 云函数：评论管理（仅删除）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const { requireAdmin } = require('./adminAuth')

exports.main = async (event, context) => {
  const { action, commentId, ownerToken } = event

  try {
    if (action === 'list' || action === 'delete') await requireAdmin(event, 'poemEdit')

    if (action === 'list') {
      const approved = await db.collection('comments')
        .orderBy('createTime', 'desc')
        .get()

      // 获取关联诗歌标题
      const poemsMap = {}
      const allPoemIds = [...new Set(approved.data.map(c => c.poemId))]
      for (const pid of allPoemIds) {
        try {
          const p = await db.collection('poems').doc(pid).get()
          if (p.data) poemsMap[pid] = p.data.title
        } catch (e) {}
      }

      const mapPoemTitle = (list) => list.map(c => ({
        ...c,
        poemTitle: poemsMap[c.poemId] || '未知'
      }))

      return {
        comments: mapPoemTitle(approved.data)
      }
    }

    if (action === 'delete' && commentId) {
      await db.collection('comments').doc(commentId).remove()
      return { success: true }
    }

    if (action === 'deleteOwn' && commentId) {
      const wxContext = cloud.getWXContext()
      const openid = wxContext.OPENID
      const comment = await db.collection('comments').doc(commentId).get()
      const ownedByOpenid = comment.data && comment.data.openid === openid
      const ownedByToken = comment.data && ownerToken && comment.data.ownerToken === ownerToken
      if (!ownedByOpenid && !ownedByToken) {
        return { success: false, message: 'permission denied' }
      }
      await db.collection('comments').doc(commentId).remove()
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
