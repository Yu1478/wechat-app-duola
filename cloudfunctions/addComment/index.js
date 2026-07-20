// 云函数：添加评论（默认pending）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId, content } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!poemId || !content) return { success: false }

  try {
    const nickname = content.length > 0 ? '小诗人' : '匿名用户'
    const now = new Date()
    const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`

    await db.collection('comments').add({
      data: {
        poemId,
        content: content.trim(),
        nickname,
        openid,
        status: 'pending',
        createTime: timeStr,
        updateTime: timeStr
      }
    })
    return { success: true }
  } catch (err) {
    console.error(err)
    return { success: false }
  }
}
