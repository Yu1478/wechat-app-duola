// 云函数：获取诗歌列表
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action, page = 1, limit = 10, keyword, grade, theme, poemId } = event

  // 浏览量+1
  if (action === 'incrementView' && poemId) {
    try {
      await db.collection('poems').doc(poemId).update({
        data: { views: _.inc(1) }
      })
    } catch (e) { console.error(e) }
    return { success: true }
  }

  // 获取所有（管理后台用）
  if (action === 'all') {
    try {
      const res = await db.collection('poems')
        .orderBy('createTime', 'desc')
        .get()
      return { data: res.data }
    } catch (err) {
      return { data: [] }
    }
  }

  let query = {}
  query.status = 'published'

  if (grade) query.grade = grade
  if (theme) query.theme = theme

  // 关键词搜索（标题和作者模糊匹配）
  if (keyword) {
    const keywordRegex = keyword
    query.$or = [
      { title: { $regex: keywordRegex, $options: 'i' } },
      { author: { $regex: keywordRegex, $options: 'i' } }
    ]
  }

  try {
    let dbQuery = db.collection('poems').where(query)

    // 推荐
    if (action === 'recommended') {
      dbQuery = db.collection('poems').where({ ...query, recommended: true })
    }

    // 排序
    if (action === 'hot') {
      dbQuery = dbQuery.orderBy('likes', 'desc').orderBy('views', 'desc')
    } else {
      dbQuery = dbQuery.orderBy('createTime', 'desc')
    }

    const res = await dbQuery
      .skip((page - 1) * limit)
      .limit(limit)
      .get()

    const poems = res.data.map(item => ({
      _id: item._id,
      title: item.title,
      author: item.author,
      grade: item.grade,
      theme: item.theme,
      excerpt: item.content ? item.content.substring(0, 80) + (item.content.length > 80 ? '...' : '') : '',
      likes: item.likes || 0,
      views: item.views || 0,
      recommended: item.recommended || false,
      createTime: item.createTime,
      imageUrl: item.imageUrl || '',
      age: item.age || 0,
      teacher: item.teacher || '',
      status: item.status || 'published'
    }))

    return { data: poems }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
