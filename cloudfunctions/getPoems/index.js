// 云函数：获取诗歌列表（支持相关性排序）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 相关性评分：连续匹配>多字匹配>单字匹配
function relevanceScore(text, keyword) {
  if (!text || !keyword) return 0
  const t = text.toLowerCase()
  const k = keyword.toLowerCase()
  if (t === k) return 100
  if (t.includes(k)) return 80 + Math.min(k.length * 5, 20)
  // 连续匹配最长子串
  let maxConsecutive = 0, consecutive = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i] === k[consecutive % k.length]) {
      consecutive++
      maxConsecutive = Math.max(maxConsecutive, consecutive)
    } else {
      consecutive = 0
    }
  }
  if (maxConsecutive >= 3) return 60 + Math.min(maxConsecutive * 3, 20)
  if (maxConsecutive >= 2) return 40 + maxConsecutive * 5
  // 包含任意字符
  let matchCount = 0
  for (const ch of k) { if (t.includes(ch)) matchCount++ }
  return matchCount * 10
}

exports.main = async (event) => {
  const { action, page = 1, limit = 10, keyword, grade, theme, poemId } = event

  // 浏览量+1
  if (action === 'incrementView' && poemId) {
    try {
      await db.collection('poems').doc(poemId).update({ data: { views: _.inc(1) } })
    } catch (e) {}
    return { success: true }
  }

  // 获取所有（管理后台用）
  if (action === 'all') {
    const res = await db.collection('poems').orderBy('createTime', 'desc').get()
    return { data: res.data }
  }

  let query = { status: 'published' }
  if (grade) query.grade = grade
  if (theme) query.theme = theme

  // 关键词搜索（标题和作者模糊匹配）
  if (keyword) {
    query.$or = [
      { title: { $regex: keyword, $options: 'i' } },
      { author: { $regex: keyword, $options: 'i' } }
    ]
  }

  try {
    let dbQuery = db.collection('poems').where(query)

    if (action === 'recommended') {
      dbQuery = db.collection('poems').where({ ...query, recommended: true })
    }

    // 排序
    if (action === 'hot') {
      dbQuery = dbQuery.orderBy('likes', 'desc')
    } else if (!keyword) {
      dbQuery = dbQuery.orderBy('createTime', 'desc')
    }
    // 有关键词时不指定排序，后面用相关性重排

    const res = await dbQuery.limit(100).get()
    let poems = res.data

    // 关键词相关性重排
    if (keyword && poems.length > 0) {
      poems = poems.map(p => ({
        ...p,
        _score: Math.max(relevanceScore(p.title, keyword), relevanceScore(p.author, keyword))
      })).sort((a, b) => b._score - a._score)
    }

    // 分页
    const start = (page - 1) * limit
    const paged = poems.slice(start, start + limit)

    const result = paged.map(item => ({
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

    return { data: result }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
