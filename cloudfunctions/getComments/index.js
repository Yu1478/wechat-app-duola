// 云函数：获取评论
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId, ownerToken } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  if (!poemId) return { data: [] }

  try {
    const res = await db.collection('comments')
      .where({ poemId })
      .orderBy('createTime', 'desc')
      .get()

    return {
      data: res.data.map(item => ({
        ...item,
        isMine: item.openid === openid || (!!ownerToken && item.ownerToken === ownerToken)
      }))
    }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
