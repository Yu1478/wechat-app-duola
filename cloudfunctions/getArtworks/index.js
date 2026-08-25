const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function relevanceScore(text, keyword) {
  if (!text || !keyword) return 0
  const t = text.toLowerCase()
  const k = keyword.toLowerCase()
  if (t === k) return 100
  if (t.includes(k)) return 80 + Math.min(k.length * 5, 20)
  let matchCount = 0
  for (const ch of k) if (t.includes(ch)) matchCount++
  return matchCount * 10
}

function readTimeValue(value) {
  if (!value) return 0
  const time = new Date(String(value).replace(/-/g, '/')).getTime()
  return Number.isFinite(time) ? time : 0
}

async function fetchAllArtworks() {
  const countRes = await db.collection('artworks').count()
  const total = countRes.total || 0
  const batchSize = 100
  const tasks = []
  for (let skip = 0; skip < total; skip += batchSize) {
    tasks.push(db.collection('artworks').skip(skip).limit(batchSize).get())
  }
  const batches = await Promise.all(tasks)
  return batches.reduce((list, res) => list.concat(res.data || []), [])
}

async function fetchAllColumns() {
  const res = await db.collection('artworkColumns')
    .orderBy('createTime', 'desc')
    .limit(200)
    .get()
  return res.data || []
}

function matchesKeyword(item, keyword) {
  if (!keyword) return true
  const regex = new RegExp(escapeRegex(keyword), 'i')
  return regex.test(item.title || '') ||
    regex.test(item.author || '') ||
    regex.test(item.description || '') ||
    regex.test(item.keywordText || '') ||
    (item.keywords || []).some(keywordItem => regex.test(keywordItem))
}

function sortArtworks(artworks, action, keyword) {
  if (keyword) {
    return artworks.map(item => ({
      ...item,
      _score: Math.max(
        relevanceScore(item.title, keyword),
        relevanceScore(item.author, keyword),
        relevanceScore(item.description, keyword)
      )
    })).sort((a, b) => b._score - a._score || readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime))
  }

  if (action === 'hot') {
    return artworks.sort((a, b) =>
      Number(b.likes || 0) - Number(a.likes || 0) ||
      Number(b.views || 0) - Number(a.views || 0) ||
      readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime)
    )
  }

  return artworks.sort((a, b) =>
    readTimeValue(b.createTime || b.updateTime) - readTimeValue(a.createTime || a.updateTime) ||
    String(b._id || '').localeCompare(String(a._id || ''))
  )
}

exports.main = async (event) => {
  const { action, page = 1, limit = 10, keyword, theme, columnId, artworkId, liked } = event
  const searchKeyword = String(keyword || '').trim()

  if (action === 'columns') {
    try {
      let columns = await fetchAllColumns()
      columns = columns.filter(item => (item.status || 'published') === 'published')
      const artworks = await fetchAllArtworks().catch(() => [])
      return {
        data: columns.map(column => {
          const count = artworks.filter(item => item.columnId === column._id && (item.status || 'published') === 'published').length
          return {
            _id: column._id,
            name: column.name,
            imageUrl: column.imageUrl || '',
            imageFileID: column.imageFileID || '',
            artworkCount: count || column.artworkCount || 0,
            createTime: column.createTime || ''
          }
        })
      }
    } catch (err) {
      console.error(err)
      return { data: [] }
    }
  }

  if (action === 'incrementView' && artworkId) {
    try {
      await db.collection('artworks').doc(artworkId).update({ data: { views: _.inc(1) } })
    } catch (e) {}
    return { success: true }
  }

  if (action === 'like' && artworkId) {
    try {
      await db.collection('artworks').doc(artworkId).update({ data: { likes: _.inc(liked ? 1 : -1) } })
    } catch (e) {}
    return { success: true }
  }

  try {
    let artworks = await fetchAllArtworks()
    artworks = artworks.filter(item => (item.status || 'published') === 'published')
    if (columnId) artworks = artworks.filter(item => item.columnId === columnId)
    if (theme) artworks = artworks.filter(item => item.theme === theme)
    if (searchKeyword) artworks = artworks.filter(item => matchesKeyword(item, searchKeyword))
    artworks = sortArtworks(artworks, action, searchKeyword)

    const start = (page - 1) * limit
    const paged = artworks.slice(start, start + limit)
    return {
      data: paged.map(item => ({
        _id: item._id,
        title: item.title,
        author: item.author,
        columnId: item.columnId || '',
        columnName: item.columnName || '',
        grade: item.grade,
        teacher: item.teacher || '',
        theme: item.theme,
        keywords: item.keywords || (item.keywordText ? String(item.keywordText).split(/\s+/).filter(Boolean) : []),
        keywordText: item.keywordText || '',
        medium: item.medium || '',
        description: item.description || '',
        excerpt: item.description ? item.description.substring(0, 60) + (item.description.length > 60 ? '...' : '') : '',
        imageUrl: item.imageUrl || '',
        imageFileID: item.imageFileID || '',
        likes: item.likes || 0,
        views: item.views || 0,
        createTime: item.createTime,
        status: item.status || 'published'
      }))
    }
  } catch (err) {
    console.error(err)
    return { data: [] }
  }
}
