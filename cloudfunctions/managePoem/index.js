// 云函数：管理诗歌（创建/更新/删除/推荐/上下架）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action, poemId, title, author, grade, age, teacher, theme, content, imageUrl, recommended, status } = event

  try {
    if (action === 'create') {
      const now = new Date()
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
      await db.collection('poems').add({
        data: {
          title, author, grade, age: parseInt(age) || 0,
          teacher: teacher || '', theme, content,
          imageUrl: imageUrl || '',
          likes: 0, views: 0,
          recommended: recommended || false,
          status: status || 'published',
          createTime: timeStr,
          updateTime: timeStr
        }
      })
      return { success: true }
    }

    if (action === 'update' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: {
          title, author, grade, age: parseInt(age) || 0,
          teacher, theme, content, imageUrl,
          recommended,
          status,
          updateTime: new Date().toISOString()
        }
      })
      return { success: true }
    }

    if (action === 'delete' && poemId) {
      await db.collection('poems').doc(poemId).remove()
      // 同时删除关联评论
      await db.collection('comments').where({ poemId }).remove()
      return { success: true }
    }

    if (action === 'toggleRecommend' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: { recommended }
      })
      return { success: true }
    }

    if (action === 'toggleStatus' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: { status }
      })
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
