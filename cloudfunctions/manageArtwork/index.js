const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseKeywords(value) {
  return String(value || '')
    .split(/[\s,，、;；|]+/)
    .map(item => item.trim())
    .filter(Boolean)
}

async function ensureCollection(name) {
  try {
    await db.collection(name).limit(1).get()
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (!/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) {
      throw err
    }
    await db.createCollection(name).catch(createErr => {
      const createMessage = String(createErr && (createErr.errMsg || createErr.message || createErr))
      if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMessage)) {
        throw createErr
      }
    })
  }
}

exports.main = async (event) => {
  const { action, artworkId, columnId, columnName, columnImageFileID, author, keywords, imageFileID, imageUrl, status } = event

  try {
    await ensureCollection('artworks')
    await ensureCollection('artworkColumns')

    if (action === 'listColumns') {
      const res = await db.collection('artworkColumns')
        .orderBy('createTime', 'desc')
        .limit(200)
        .get()
      return { success: true, data: res.data || [] }
    }

    if (action === 'createColumn') {
      const name = String(columnName || '').trim()
      if (!name) return { success: false, message: '请填写专栏名称' }
      if (!columnImageFileID) return { success: false, message: '请上传专栏图片' }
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

    if (action === 'list') {
      const res = await db.collection('artworks')
        .orderBy('createTime', 'desc')
        .limit(200)
        .get()
      return { success: true, data: res.data || [] }
    }

    if (action === 'create') {
      const parsedKeywords = parseKeywords(keywords)
      if (!columnId) return { success: false, message: '请选择专栏' }
      if (!imageFileID && !imageUrl) return { success: false, message: '请先上传图片' }
      if (!String(author || '').trim()) return { success: false, message: '请填写作者' }
      if (parsedKeywords.length === 0) return { success: false, message: '请填写关键词' }

      const now = formatTime()
      const columnRes = await db.collection('artworkColumns').doc(columnId).get().catch(() => ({ data: null }))
      if (!columnRes.data) return { success: false, message: '专栏不存在' }
      await db.collection('artworks').add({
        data: {
          title: parsedKeywords.slice(0, 3).join(' · '),
          columnId,
          columnName: columnRes.data.name || '',
          author: String(author || '').trim(),
          keywords: parsedKeywords,
          keywordText: parsedKeywords.join(' '),
          theme: columnRes.data.name || parsedKeywords[0],
          description: parsedKeywords.join('、'),
          imageFileID: imageFileID || '',
          imageUrl: imageUrl || imageFileID || '',
          likes: 0,
          views: 0,
          status: status || 'published',
          createTime: now,
          updateTime: now
        }
      })
      await db.collection('artworkColumns').doc(columnId).update({
        data: { artworkCount: db.command.inc(1), updateTime: now }
      }).catch(() => {})
      return { success: true }
    }

    if (action === 'deleteColumn' && columnId) {
      const artworksRes = await db.collection('artworks').where({ columnId }).limit(1).get()
      if ((artworksRes.data || []).length > 0) return { success: false, message: '请先删除专栏内作品' }
      const doc = await db.collection('artworkColumns').doc(columnId).get().catch(() => ({ data: null }))
      await db.collection('artworkColumns').doc(columnId).remove()
      const fileID = doc.data && doc.data.imageFileID
      if (fileID) await cloud.deleteFile({ fileList: [fileID] }).catch(() => {})
      return { success: true }
    }

    if (action === 'delete' && artworkId) {
      const doc = await db.collection('artworks').doc(artworkId).get().catch(() => ({ data: null }))
      await db.collection('artworks').doc(artworkId).remove()
      const fileID = doc.data && doc.data.imageFileID
      if (fileID) await cloud.deleteFile({ fileList: [fileID] }).catch(() => {})
      if (doc.data && doc.data.columnId) {
        await db.collection('artworkColumns').doc(doc.data.columnId).update({
          data: { artworkCount: db.command.inc(-1), updateTime: formatTime() }
        }).catch(() => {})
      }
      return { success: true }
    }

    if (action === 'toggleStatus' && artworkId) {
      await db.collection('artworks').doc(artworkId).update({
        data: {
          status: status === 'draft' ? 'draft' : 'published',
          updateTime: formatTime()
        }
      })
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
