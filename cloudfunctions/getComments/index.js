// 云函数：获取已通过的评论
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId } = event
  if (!poemId) return { data: [] }

  try {
    const res = await db.collection('comments')
      .where({
        poemId,
        status: 'approved'
      })
      .orderBy('createTime', 'desc')
      .get()

    return { data: res.data }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
