const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { poemId } = event
  if (!poemId) return { data: null }
  try {
    const res = await db.collection('poems').doc(poemId).get()
    return { data: res.data || null }
  } catch (err) {
    return { data: null }
  }
}
