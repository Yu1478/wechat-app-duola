const cloud = require('wx-server-sdk')
const { requireAdmin } = require('./adminAuth')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseKeywords(value) {
  const source = Array.isArray(value) ? value.join(' ') : value
  return String(source || '')
    .split(/[\s,，、;；|]+/)
    .map(item => item.trim())
    .filter(Boolean)
}

async function ensureCollection(name) {
  try {
    await db.collection(name).limit(1).get()
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (!/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) throw err
    await db.createCollection(name).catch(createErr => {
      const createMessage = String(createErr && (createErr.errMsg || createErr.message || createErr))
      if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMessage)) throw createErr
    })
  }
}

async function getColumn(columnId) {
  if (!columnId) return null
  const res = await db.collection('artworkColumns').doc(columnId).get().catch(() => ({ data: null }))
  return res.data || null
}

function buildArtworkData(input, column, now, existing) {
  const keywords = parseKeywords(input.keywords)
  const title = String(input.title || '').trim()
  const author = String(input.author || '').trim()
  return {
    title,
    columnId: input.columnId,
    columnName: column.name || '',
    author,
    keywords,
    keywordText: keywords.join(' '),
    theme: column.name || keywords[0] || '绘画',
    description: keywords.join('、'),
    imageFileID: input.imageFileID || '',
    imageUrl: input.imageUrl || input.imageFileID || '',
    likes: existing ? Number(existing.likes || 0) : 0,
    views: existing ? Number(existing.views || 0) : 0,
    status: input.status === 'draft' ? 'draft' : 'published',
    createTime: existing ? existing.createTime : now,
    updateTime: now
  }
}

function validateArtwork(input) {
  if (!input.columnId) return '请选择专栏'
  if (!String(input.title || '').trim()) return '请填写作品名称'
  if (!String(input.author || '').trim()) return '请填写作者'
  if (!input.imageFileID && !input.imageUrl) return '请上传作品图片'
  return ''
}

async function updateColumnCount(columnId, amount, now) {
  if (!columnId || !amount) return
  await db.collection('artworkColumns').doc(columnId).update({
    data: { artworkCount: db.command.inc(amount), updateTime: now }
  }).catch(() => {})
}

exports.main = async (event) => {
  const {
    action, artworkId, columnId, columnName, columnImageFileID,
    title, author, keywords, imageFileID, imageUrl, status, artworks
  } = event

  try {
    await ensureCollection('artworks')
    await ensureCollection('artworkColumns')

    const permissions = {
      createColumn: 'columnManage',
      updateColumn: 'columnManage',
      deleteColumn: 'columnManage',
      create: 'artworkCreate',
      batchCreate: 'artworkCreate',
      update: 'artworkEdit',
      toggleStatus: 'artworkEdit',
      delete: 'artworkDelete',
      listArtworksByColumn: 'artworkEdit',
      removeArtworksFromColumn: 'artworkEdit',
      addArtworksToColumn: 'artworkEdit'
    }
    await requireAdmin(event, permissions[action])

    if (action === 'listColumns') {
      const [colRes, totalResult] = await Promise.all([
        db.collection('artworkColumns').orderBy('createTime', 'desc').limit(200).get(),
        db.collection('artworks').where({}).count()
      ])
      const total = totalResult.total
      const allArtworks = []
      const batchSize = 100
      for (let skip = 0; skip < total; skip += batchSize) {
        const batch = await db.collection('artworks')
          .field({ columnId: true, status: true })
          .skip(skip).limit(batchSize).get()
        allArtworks.push(...(batch.data || []))
      }
      const columns = (colRes.data || []).map(col => ({
        ...col,
        artworkCount: allArtworks.filter(a => (a.status || 'published') === 'published' && a.columnId === col._id).length
      }))
      return { success: true, data: columns }
    }

    if (action === 'createColumn') {
      const name = String(columnName || '').trim()
      if (!name) return { success: false, message: '请填写专栏名称' }
      if (!columnImageFileID) return { success: false, message: '请上传专栏图片' }
      const duplicate = await db.collection('artworkColumns').where({ name }).limit(1).get()
      if ((duplicate.data || []).length) return { success: false, message: '专栏名称已存在' }
      const now = formatTime()
      await db.collection('artworkColumns').add({
        data: {
          name,
          imageFileID: columnImageFileID,
          imageUrl: columnImageFileID,
          status: status || 'published',
          artworkCount: 0,
          createTime: now,
          updateTime: now
        }
      })
      return { success: true }
    }

    if (action === 'updateColumn' && columnId) {
      const now = formatTime()
      const updateData = { updateTime: now }
      if (columnName !== undefined && String(columnName).trim()) {
        updateData.name = String(columnName).trim()
      }
      if (columnImageFileID !== undefined) {
        updateData.imageFileID = columnImageFileID
        updateData.imageUrl = columnImageFileID
      }
      await db.collection('artworkColumns').doc(columnId).update({ data: updateData })
      if (updateData.name) {
        await db.collection('artworks').where({ columnId }).update({
          data: { columnName: updateData.name, updateTime: now }
        }).catch(() => {})
      }
      return { success: true }
    }

    if (action === 'list') {
      const res = await db.collection('artworks').orderBy('createTime', 'desc').limit(200).get()
      return { success: true, data: res.data || [] }
    }

    if (action === 'create') {
      const input = { columnId, title, author, keywords, imageFileID, imageUrl, status }
      const validationError = validateArtwork(input)
      if (validationError) return { success: false, message: validationError }
      const column = await getColumn(columnId)
      if (!column) return { success: false, message: '专栏不存在' }
      const now = formatTime()
      const result = await db.collection('artworks').add({ data: buildArtworkData(input, column, now) })
      await updateColumnCount(columnId, 1, now)
      return { success: true, data: { artworkId: result._id } }
    }

    if (action === 'batchCreate') {
      const list = Array.isArray(artworks) ? artworks.slice(0, 20) : []
      if (!list.length) return { success: false, message: '请选择需要导入的作品图片' }
      if (Array.isArray(artworks) && artworks.length > 20) return { success: false, message: '单次最多导入20幅作品' }
      const sharedAuthor = String(author || '').trim()
      if (!sharedAuthor) return { success: false, message: '请填写作者' }
      const column = await getColumn(columnId)
      if (!column) return { success: false, message: '请选择有效专栏' }

      for (let index = 0; index < list.length; index++) {
        const error = validateArtwork({ ...list[index], columnId, author: sharedAuthor })
        if (error) return { success: false, message: `第${index + 1}幅作品：${error}` }
      }

      const now = formatTime()
      const createdIds = []
      try {
        for (const item of list) {
          const result = await db.collection('artworks').add({
            data: buildArtworkData({
              ...item,
              columnId,
              author: sharedAuthor,
              keywords: item.keywords || keywords,
              status: 'published'
            }, column, now)
          })
          createdIds.push(result._id)
        }
      } catch (err) {
        await Promise.all(createdIds.map(id => db.collection('artworks').doc(id).remove().catch(() => {})))
        const uploadedFiles = list.map(item => item.imageFileID).filter(Boolean)
        if (uploadedFiles.length) await cloud.deleteFile({ fileList: uploadedFiles }).catch(() => {})
        throw err
      }
      await updateColumnCount(columnId, createdIds.length, now)
      return { success: true, successCount: createdIds.length, data: { artworkIds: createdIds } }
    }

    if (action === 'update' && artworkId) {
      const currentRes = await db.collection('artworks').doc(artworkId).get().catch(() => ({ data: null }))
      const current = currentRes.data
      if (!current) return { success: false, message: '绘画作品不存在' }
      const nextImageFileID = imageFileID === undefined ? current.imageFileID : imageFileID
      const input = {
        columnId: columnId || current.columnId,
        title: title === undefined ? current.title : title,
        author: author === undefined ? current.author : author,
        keywords: keywords === undefined ? current.keywords : keywords,
        imageFileID: nextImageFileID,
        imageUrl: imageUrl === undefined
          ? (imageFileID === undefined ? current.imageUrl : nextImageFileID)
          : imageUrl,
        status: status === undefined ? current.status : status
      }
      const validationError = validateArtwork(input)
      if (validationError) return { success: false, message: validationError }
      const column = await getColumn(input.columnId)
      if (!column) return { success: false, message: '专栏不存在' }
      const now = formatTime()
      await db.collection('artworks').doc(artworkId).update({
        data: buildArtworkData(input, column, now, current)
      })
      if (current.columnId !== input.columnId) {
        await updateColumnCount(current.columnId, -1, now)
        await updateColumnCount(input.columnId, 1, now)
      }
      if (current.imageFileID && input.imageFileID && current.imageFileID !== input.imageFileID) {
        await cloud.deleteFile({ fileList: [current.imageFileID] }).catch(() => {})
      }
      return { success: true }
    }

    if (action === 'deleteColumn' && columnId) {
      // 自动将专栏内作品移出（设置空专栏）
      const now = formatTime()
      const artworksInCol = await db.collection('artworks').where({ columnId }).get()
      for (const aw of (artworksInCol.data || [])) {
        await db.collection('artworks').doc(aw._id).update({
          data: { columnId: '', columnName: '', updateTime: now }
        }).catch(() => {})
      }
      const doc = await db.collection('artworkColumns').doc(columnId).get().catch(() => ({ data: null }))
      await db.collection('artworkColumns').doc(columnId).remove()
      const fileID = doc.data && doc.data.imageFileID
      if (fileID) await cloud.deleteFile({ fileList: [fileID] }).catch(() => {})
      return { success: true }
    }

    if (action === 'listArtworksByColumn' && columnId) {
      const artworksRes = await db.collection('artworks').where({ columnId }).get()
      return { success: true, data: (artworksRes.data || []).map(a => ({
        _id: a._id,
        title: a.title, author: a.author, keywords: a.keywords,
        keywordText: a.keywordText || '', likes: a.likes || 0, views: a.views || 0,
        imageFileID: a.imageFileID || a.imageUrl || '',
        status: a.status || 'published', createTime: a.createTime
      })) }
    }

    if (action === 'removeArtworksFromColumn' && columnId && event.artworkIds) {
      const ids = Array.isArray(event.artworkIds) ? event.artworkIds : [event.artworkIds]
      const now = formatTime()
      for (const id of ids) {
        await db.collection('artworks').doc(id).update({
          data: { columnId: '', columnName: '', updateTime: now }
        }).catch(() => {})
      }
      await updateColumnCount(columnId, -ids.length, now)
      return { success: true, data: { removedCount: ids.length } }
    }

    if (action === 'addArtworksToColumn' && columnId && event.artworkIds) {
      const col = await getColumn(columnId)
      if (!col) return { success: false, message: '专栏不存在' }
      const ids = Array.isArray(event.artworkIds) ? event.artworkIds : [event.artworkIds]
      const now = formatTime()
      for (const id of ids) {
        await db.collection('artworks').doc(id).update({
          data: { columnId, columnName: col.name, updateTime: now }
        }).catch(() => {})
      }
      await updateColumnCount(columnId, ids.length, now)
      return { success: true, data: { addedCount: ids.length } }
    }

    if (action === 'delete' && artworkId) {
      const doc = await db.collection('artworks').doc(artworkId).get().catch(() => ({ data: null }))
      if (!doc.data) return { success: false, message: '绘画作品不存在' }
      await db.collection('artworks').doc(artworkId).remove()
      if (doc.data.imageFileID) await cloud.deleteFile({ fileList: [doc.data.imageFileID] }).catch(() => {})
      await updateColumnCount(doc.data.columnId, -1, formatTime())
      return { success: true }
    }

    if (action === 'toggleStatus' && artworkId) {
      await db.collection('artworks').doc(artworkId).update({
        data: { status: status === 'draft' ? 'draft' : 'published', updateTime: formatTime() }
      })
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
