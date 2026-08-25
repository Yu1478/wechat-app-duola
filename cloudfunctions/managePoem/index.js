// 云函数：管理诗歌（创建/更新/删除/推荐/上下架）
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const { requireAdmin } = require('./adminAuth')

const ADMIN_ACTION_PERMISSIONS = {
  create: 'poemCreate',
  update: 'poemEdit',
  delete: 'poemDelete',
  toggleRecommend: 'poemEdit',
  toggleStatus: 'poemEdit',
  clearBgImage: 'poemEdit',
  listPendingBgImages: 'imageReview',
  publishBgImage: 'imageReview',
  approveBgImage: 'imageReview',
  rejectBgImage: 'imageReview',
  resetEngagementStats: 'statsReset'
}

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function normalizeAge(value) {
  const parsed = parseInt(value, 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : ''
}

async function addRecording(record) {
  try {
    return await db.collection('recordings').add({ data: record })
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (!/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) {
      throw err
    }
    await db.createCollection('recordings').catch((createErr) => {
      const createMessage = String(createErr && (createErr.errMsg || createErr.message || createErr))
      if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMessage)) {
        throw createErr
      }
    })
    return db.collection('recordings').add({ data: record })
  }
}

async function resetCollectionFields(collectionName, fields) {
  try {
    const res = await db.collection(collectionName).limit(1000).get()
    const tasks = (res.data || []).map(item => db.collection(collectionName).doc(item._id).update({ data: fields }))
    await Promise.all(tasks)
    return tasks.length
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) {
      return 0
    }
    throw err
  }
}

function normalizeOpacity(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 45
  return Math.max(0, Math.min(100, parsed))
}

exports.main = async (event, context) => {
  const { action, poemId, title, author, grade, age, teacher, theme, content, imageUrl, recommended, status, audioFileID, bgImageFileID, bgImageOpacity, fileID, uploaderName, submissionId, recordingId, liked, nickname, duration } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const requiredPermission = ADMIN_ACTION_PERMISSIONS[action]
    if (requiredPermission) await requireAdmin(event, requiredPermission)

    if (action === 'create') {
      const now = new Date()
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
      await db.collection('poems').add({
        data: {
          title, author, grade, age: normalizeAge(age),
          teacher: teacher || '', theme, content,
          imageUrl: imageUrl || '',
          likes: 0, views: 0,
          recommended: recommended || false,
          status: status || 'published',
          createTime: timeStr,
          updateTime: timeStr
        }
      })
      return { success: true }
    }

    if (action === 'update' && poemId) {
      const updateData = { updateTime: new Date().toISOString() }
      if (title !== undefined) updateData.title = title
      if (author !== undefined) updateData.author = author
      if (grade !== undefined) updateData.grade = grade
      if (age !== undefined) updateData.age = normalizeAge(age)
      if (teacher !== undefined) updateData.teacher = teacher
      if (theme !== undefined) updateData.theme = theme
      if (content !== undefined) updateData.content = content
      if (imageUrl !== undefined) updateData.imageUrl = imageUrl
      if (audioFileID !== undefined) updateData.audioFileID = audioFileID
      if (bgImageFileID !== undefined) updateData.bgImageFileID = bgImageFileID
      if (bgImageOpacity !== undefined) updateData.bgImageOpacity = normalizeOpacity(bgImageOpacity)
      if (recommended !== undefined) updateData.recommended = recommended
      if (status !== undefined) updateData.status = status

      await db.collection('poems').doc(poemId).update({
        data: updateData
      })
      return { success: true }
    }

    if (action === 'submitBgImage' && poemId && fileID) {
      const poemRes = await db.collection('poems').doc(poemId).get()
      if (!poemRes.data) return { success: false, message: '诗歌不存在' }

      const now = formatTime()
      await db.collection('poems').doc(poemId).update({
        data: {
          pendingBgImage: {
            fileID,
            uploaderName: uploaderName || '小诗人',
            bgImageOpacity: 45,
            status: 'pending',
            createTime: now,
            updateTime: now
          },
          updateTime: new Date().toISOString()
        }
      })
      return { success: true }
    }

    if (action === 'listPendingBgImages') {
      try {
        const res = await db.collection('poems')
          .where({ 'pendingBgImage.status': 'pending' })
          .get()
        const data = res.data.map(poem => ({
          _id: poem._id,
          poemId: poem._id,
          poemTitle: poem.title || '',
          poemAuthor: poem.author || '',
          poemContent: poem.content || '',
          poemAge: poem.age || '',
          poemTeacher: poem.teacher || '',
          fileID: poem.pendingBgImage.fileID,
          uploaderName: poem.pendingBgImage.uploaderName || '小诗人',
          bgImageOpacity: normalizeOpacity(poem.pendingBgImage.bgImageOpacity),
          createTime: poem.pendingBgImage.createTime || '',
          updateTime: poem.pendingBgImage.updateTime || ''
        })).sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)))
        return { success: true, data }
      } catch (err) {
        console.error('listPendingBgImages failed:', err)
        return { success: false, message: err.message, data: [] }
      }
    }

    if (action === 'publishBgImage' && poemId && fileID) {
      const opacity = normalizeOpacity(bgImageOpacity)
      await db.collection('poems').doc(poemId).update({
        data: {
          bgImageFileID: fileID,
          imageUrl: fileID,
          bgImageOpacity: opacity,
          pendingBgImage: _.remove(),
          updateTime: new Date().toISOString()
        }
      })

      const updated = await db.collection('poems').doc(poemId).get()
      return {
        success: true,
        data: {
          poemId,
          bgImageFileID: updated.data.bgImageFileID || '',
          imageUrl: updated.data.imageUrl || '',
          bgImageOpacity: updated.data.bgImageOpacity || opacity
        }
      }
    }

    if (action === 'clearBgImage' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: {
          bgImageFileID: _.remove(),
          bgImageOpacity: _.remove(),
          imageUrl: '',
          pendingBgImage: _.remove(),
          updateTime: new Date().toISOString()
        }
      })
      return { success: true, data: { poemId } }
    }

    if (action === 'resetEngagementStats') {
      const poemCount = await resetCollectionFields('poems', {
        likes: 0,
        views: 0,
        updateTime: new Date().toISOString()
      })
      const recordingCount = await resetCollectionFields('recordings', {
        likes: 0,
        updateTime: new Date().toISOString()
      })
      return {
        success: true,
        data: {
          poemCount,
          recordingCount
        }
      }
    }

    if (action === 'approveBgImage' && submissionId) {
      const poemRes = await db.collection('poems').doc(submissionId).get()
      const poem = poemRes.data
      const pending = poem && poem.pendingBgImage
      if (!pending || !pending.fileID || pending.status !== 'pending') {
        return { success: false, message: '待审图片不存在' }
      }

      await db.collection('poems').doc(submissionId).update({
        data: {
          bgImageFileID: pending.fileID,
          imageUrl: pending.fileID,
          bgImageOpacity: normalizeOpacity(bgImageOpacity !== undefined ? bgImageOpacity : pending.bgImageOpacity),
          pendingBgImage: _.remove(),
          updateTime: new Date().toISOString()
        }
      })
      return {
        success: true,
        data: {
          poemId: submissionId,
          bgImageFileID: pending.fileID,
          imageUrl: pending.fileID,
          bgImageOpacity: normalizeOpacity(bgImageOpacity !== undefined ? bgImageOpacity : pending.bgImageOpacity)
        }
      }
    }

    if (action === 'rejectBgImage' && submissionId) {
      await db.collection('poems').doc(submissionId).update({
        data: {
          pendingBgImage: _.remove(),
          updateTime: new Date().toISOString()
        }
      })
      return { success: true }
    }

    if (action === 'addRecording' && poemId && fileID) {
      const now = formatTime()
      const record = {
        poemId,
        fileID,
        nickname: String(nickname || '小诗人').trim() || '小诗人',
        openid,
        duration: Number(duration) || 0,
        likes: 0,
        status: 'approved',
        createTime: now,
        updateTime: now
      }
      const res = await addRecording(record)
      return { success: true, data: { _id: res._id, ...record, isMine: true } }
    }

    if (action === 'listRecordings' && poemId) {
      const res = await db.collection('recordings')
        .where({ poemId, status: 'approved' })
        .orderBy('likes', 'desc')
        .orderBy('createTime', 'desc')
        .get()
      return {
        success: true,
        data: res.data.map(item => ({
          ...item,
          isMine: item.openid === openid
        }))
      }
    }

    if (action === 'likeRecording' && recordingId) {
      await db.collection('recordings').doc(recordingId).update({
        data: {
          likes: _.inc(liked ? 1 : -1),
          updateTime: new Date().toISOString()
        }
      })
      return { success: true }
    }

    if (action === 'deleteOwnRecording' && recordingId) {
      const record = await db.collection('recordings').doc(recordingId).get()
      if (!record.data || record.data.openid !== openid) {
        return { success: false, message: 'permission denied' }
      }
      await db.collection('recordings').doc(recordingId).remove()
      if (record.data.fileID) {
        await cloud.deleteFile({ fileList: [record.data.fileID] }).catch(() => {})
      }
      return { success: true }
    }

    if (action === 'delete' && poemId) {
      await db.collection('poems').doc(poemId).remove()
      // 同时删除关联评论
      await db.collection('comments').where({ poemId }).remove()
      return { success: true }
    }

    if (action === 'toggleRecommend' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: { recommended }
      })
      return { success: true }
    }

    if (action === 'toggleStatus' && poemId) {
      await db.collection('poems').doc(poemId).update({
        data: { status }
      })
      return { success: true }
    }

    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
