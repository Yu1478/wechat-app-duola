// 云函数：评论审核管理
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { action, commentId } = event

  try {
    if (action === 'list') {
      const pending = await db.collection('comments')
        .where({ status: 'pending' })
        .orderBy('createTime', 'desc')
        .get()

      const approved = await db.collection('comments')
        .where({ status: 'approved' })
        .orderBy('createTime', 'desc')
        .get()

      // 获取关联诗歌标题
      const poemsMap = {}
      const allPoemIds = [...new Set([
        ...pending.data.map(c => c.poemId),
        ...approved.data.map(c => c.poemId)
      ])]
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
        pending: mapPoemTitle(pending.data),
        approved: mapPoemTitle(approved.data)
      }
    }

    if (action === 'approve' && commentId) {
      await db.collection('comments').doc(commentId).update({
        data: { status: 'approved' }
      })
      return { success: true }
    }

    if (action === 'reject' && commentId) {
      await db.collection('comments').doc(commentId).update({
        data: { status: 'rejected' }
      })
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
