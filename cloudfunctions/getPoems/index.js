// 云函数：获取诗歌列表（支持相关性排序）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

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

function normalizeAge(value) {
  const age = parseInt(value, 10)
  return Number.isFinite(age) && age > 0 ? age : ''
}

function readAge(item) {
  return normalizeAge(item.age || item['年龄'] || item.authorAge)
}

async function fetchAllPoems() {
  const countRes = await db.collection('poems').count()
  const total = countRes.total || 0
  const batchSize = 100
  const tasks = []

  for (let skip = 0; skip < total; skip += batchSize) {
    tasks.push(db.collection('poems').skip(skip).limit(batchSize).get())
  }

  const batches = await Promise.all(tasks)
  return batches.reduce((list, res) => list.concat(res.data || []), [])
}

function matchesKeyword(poem, keyword) {
  if (!keyword) return true
  const regex = new RegExp(escapeRegex(keyword), 'i')
  return regex.test(poem.title || '') ||
    regex.test(poem.author || '') ||
    regex.test(poem.content || '')
}

function readTimeValue(value) {
  if (!value) return 0
  const normalized = String(value).replace(/-/g, '/')
  const time = new Date(normalized).getTime()
  return Number.isFinite(time) ? time : 0
}

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function fetchAllColumns() {
  const res = await db.collection('poemColumns')
    .orderBy('createTime', 'desc')
    .limit(200)
    .get()
  return res.data || []
}

function sortPoems(poems, action, keyword) {
  if (keyword) {
    return poems.map(p => ({
      ...p,
      _score: Math.max(relevanceScore(p.title, keyword), relevanceScore(p.author, keyword), relevanceScore(p.content, keyword))
    })).sort((a, b) => b._score - a._score || readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime))
  }

  if (action === 'hot') {
    return poems.sort((a, b) =>
      Number(b.likes || 0) - Number(a.likes || 0) ||
      Number(b.views || 0) - Number(a.views || 0) ||
      readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime)
    )
  }

  return poems.sort((a, b) =>
    readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime) ||
    String(b._id || '').localeCompare(String(a._id || ''))
  )
}

exports.main = async (event) => {
  const { action, page = 1, limit = 10, keyword, grade, theme, columnId, poemId } = event
  const searchKeyword = String(keyword || '').trim()

  // 浏览量+1
  if (action === 'incrementView' && poemId) {
    try {
      await db.collection('poems').doc(poemId).update({ data: { views: _.inc(1) } })
    } catch (e) {}
    return { success: true }
  }

  // 获取所有（管理后台用）
  if (action === 'all') {
    const poems = await fetchAllPoems()
    return { data: sortPoems(poems, 'latest', '').map(item => ({
      ...item,
      columnId: item.columnId || '',
      columnName: item.columnName || ''
    })) }
  }

  // 获取诗歌专栏
  if (action === 'columns') {
    try {
      try { await db.collection('poemColumns').limit(1).get() } catch (e) {
        const msg = String(e && (e.errMsg || e.message || e))
        if (/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(msg)) {
          try { await db.createCollection('poemColumns') } catch (createErr) {
            const createMsg = String(createErr && (createErr.errMsg || createErr.message || createErr))
            if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMsg)) throw createErr
          }
        } else { throw e }
      }
      let columns = await fetchAllColumns()

      // 自动创建"待分类"专栏，把所有无专栏诗歌归入
      const allPoemsForMigrate = await fetchAllPoems().catch(() => [])

      // 检测是否已有"待分类"专栏
      let defaultColumn = columns.find(c => c.name === '待分类')
      if (!defaultColumn && allPoemsForMigrate.length > 0) {
        const now = formatTime(new Date())
        const result = await db.collection('poemColumns').add({
          data: { name: '待分类', imageFileID: '', imageUrl: '', poemCount: 0, status: 'published', createTime: now, updateTime: now }
        })
        const colRes = await db.collection('poemColumns').doc(result._id).get()
        defaultColumn = colRes.data
        columns = await fetchAllColumns()
      }

      // 把没有 columnId 或 columnId 为空/不存在的诗移动到"待分类"
      if (defaultColumn) {
        const unclassified1 = await db.collection('poems').where({ columnId: _.exists(false) }).get()
        const unclassified2 = await db.collection('poems').where({ columnId: '' }).get()
        const unclassified3 = await db.collection('poems').where({ columnId: _.exists(true) }).get()
        // 找出有 columnId 但不对应任何现有专栏的诗
        const columnIds = new Set(columns.map(c => c._id))
        const withColumnIds = (unclassified3.data || []).filter(p => p.columnId && !columnIds.has(p.columnId) && p.columnId !== defaultColumn._id)
        const toMove = [...(unclassified1.data || []), ...(unclassified2.data || []), ...withColumnIds]
        const seen = new Set()
        const uniqueToMove = toMove.filter(p => { if (!p._id || seen.has(p._id)) return false; seen.add(p._id); return true })

        for (const poem of uniqueToMove) {
          await db.collection('poems').doc(poem._id).update({ data: { columnId: defaultColumn._id, columnName: '待分类', updateTime: formatTime(new Date()) } })
        }
        if (uniqueToMove.length > 0) {
          await db.collection('poemColumns').doc(defaultColumn._id).update({ data: { poemCount: _.inc(uniqueToMove.length), updateTime: formatTime(new Date()) } })
          columns = await fetchAllColumns()
        }
      }

      columns = columns.filter(item => (item.status || 'published') === 'published')
      const poems = await fetchAllPoems().catch(() => [])
      return {
        data: columns.map(column => {
          const count = poems.filter(item => item.columnId === column._id && (item.status || 'published') === 'published').length
          return {
            _id: column._id,
            name: column.name,
            imageUrl: column.imageUrl || '',
            imageFileID: column.imageFileID || '',
            poemCount: count || column.poemCount || 0,
            createTime: column.createTime || ''
          }
        })
      }
    } catch (err) {
      console.error(err)
      return { data: [] }
    }
  }

  try {
    let poems = await fetchAllPoems()
    poems = poems.filter(item => (item.status || 'published') === 'published')
    if (grade) poems = poems.filter(item => item.grade === grade)
    if (theme) poems = poems.filter(item => item.theme === theme)
    if (columnId) poems = poems.filter(item => item.columnId === columnId)
    if (action === 'recommended') poems = poems.filter(item => item.recommended)
    if (searchKeyword) poems = poems.filter(item => matchesKeyword(item, searchKeyword))
    poems = sortPoems(poems, action, searchKeyword)

    // 分页
    const start = (page - 1) * limit
    const paged = poems.slice(start, start + limit)

    const result = paged.map(item => ({
      _id: item._id,
      title: item.title,
      author: item.author,
      grade: item.grade,
      theme: item.theme,
      columnId: item.columnId || '',
      columnName: item.columnName || '',
      excerpt: item.content ? item.content.substring(0, 80) + (item.content.length > 80 ? '...' : '') : '',
      likes: item.likes || 0,
      views: item.views || 0,
      recommended: item.recommended || false,
      createTime: item.createTime,
      imageUrl: item.imageUrl || '',
      bgImageFileID: item.bgImageFileID || '',
      bgImageOpacity: item.bgImageOpacity || 45,
      age: readAge(item),
      teacher: item.teacher || '',
      status: item.status || 'published'
    }))

    return { data: result }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
