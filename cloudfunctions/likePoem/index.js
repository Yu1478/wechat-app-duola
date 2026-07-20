// 云函数：点赞/取消点赞
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { poemId, liked } = event
  if (!poemId) return { success: false }

  try {
    if (liked) {
      await db.collection('poems').doc(poemId).update({
        data: { likes: _.inc(1) }
      })
    } else {
      await db.collection('poems').doc(poemId).update({
        data: { likes: _.inc(-1) }
      })
    }
    return { success: true }
  } catch (err) {
    console.error(err)
    return { success: false }
  }
}
