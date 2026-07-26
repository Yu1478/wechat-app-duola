const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!poemId) return { data: [] }

  try {
    const res = await db.collection('recordings')
      .where({ poemId, status: 'approved' })
      .orderBy('likes', 'desc')
      .orderBy('createTime', 'desc')
      .get()

    return {
      data: res.data.map(item => ({
        ...item,
        isMine: item.openid === openid
      }))
    }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
