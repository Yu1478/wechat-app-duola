const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const { requireAdmin } = require('./adminAuth')

exports.main = async (event) => {
  try {
    await requireAdmin(event, 'poemDelete')
  } catch (err) {
    return { success: false, message: err.message, deleted: 0 }
  }
  // 先查总数
  const countRes = await db.collection('poems').count()
  const total = countRes.total
  if (total === 0) return { deleted: 0 }

  // 批量删除（每批最多20条，微信云数据库限制）
  const MAX = 20
  let deleted = 0
  while (deleted < total) {
    const res = await db.collection('poems').limit(MAX).field({ _id: true }).get()
    if (res.data.length === 0) break
    const ids = res.data.map(d => d._id)
    await db.collection('poems').where({ _id: _.in(ids) }).remove()
    deleted += ids.length
  }
  return { deleted }
}
