// 云函数：添加评论（默认直接发布）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId, content, ownerToken } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!poemId || !content) return { success: false }

  try {
    const nickname = String(event.nickname || '小诗人').trim() || '小诗人'
    const now = new Date()
    const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`

    const comment = {
      poemId,
      content: content.trim(),
      nickname,
      openid,
      ownerToken: ownerToken || '',
      status: 'approved',
      createTime: timeStr,
      updateTime: timeStr
    }
    const res = await db.collection('comments').add({ data: comment })
    return { success: true, data: { _id: res._id, ...comment, isMine: true } }
  } catch (err) {
    console.error(err)
    return { success: false }
  }
}
