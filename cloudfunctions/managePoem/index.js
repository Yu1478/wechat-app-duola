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
  resetEngagementStats: 'statsReset',
  listPoemColumns: 'poemEdit',
  createPoemColumn: 'poemEdit',
  updatePoemColumn: 'poemEdit',
  deletePoemColumn: 'poemEdit',
  initDefaultColumn: 'poemCreate',
  listPoemsByColumn: 'poemEdit',
  removePoemsFromColumn: 'poemEdit',
  addPoemsToColumn: 'poemEdit'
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

exports.main = async (event, context) => {
  const { action, poemId, title, author, grade, age, teacher, theme, content, imageUrl, recommended, status, audioFileID, bgImageFileID, bgImageOpacity, fileID, uploaderName, submissionId, recordingId, liked, nickname, duration, columnId } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  try {
    const requiredPermission = ADMIN_ACTION_PERMISSIONS[action]
    if (requiredPermission) await requireAdmin(event, requiredPermission)

    if (action === 'listPoemColumns') {
      await ensureCollection('poemColumns')
      // 分页获取所有诗歌的 columnId 和 status，确保超过 100 首时仍能准确计数
      const countRes = await db.collection('poems').count()
      const totalPoems = countRes.total || 0
      const batchSize = 100
      const poemTasks = []
      for (let i = 0; i < totalPoems; i += batchSize) {
        poemTasks.push(db.collection('poems').skip(i).limit(batchSize).field({ columnId: true, status: true }).get())
      }
      const poemBatches = await Promise.all(poemTasks)
      const allPoems = poemBatches.reduce((list, r) => list.concat(r.data || []), [])

      const [colRes] = await Promise.all([
        db.collection('poemColumns').orderBy('createTime', 'desc').limit(200).get()
      ])
      const columns = (colRes.data || []).map(col => ({
        ...col,
        poemCount: allPoems.filter(p => (p.status || 'published') === 'published' && p.columnId === col._id).length
      }))
      return { success: true, data: columns }
    }

    if (action === 'listPoemsByColumn' && event.columnId) {
      // 分页获取某专栏的所有诗歌
      const countRes = await db.collection('poems').where({ columnId: event.columnId }).count()
      const total = countRes.total || 0
      const batchSize = 100
      const tasks = []
      for (let i = 0; i < total; i += batchSize) {
        tasks.push(db.collection('poems').where({ columnId: event.columnId }).skip(i).limit(batchSize).get())
      }
      const batches = await Promise.all(tasks)
      const poems = batches.reduce((list, r) => list.concat(r.data || []), [])
      return { success: true, data: poems.map(p => ({
        _id: p._id,
        title: p.title, author: p.author, grade: p.grade, theme: p.theme,
        status: p.status || 'published', recommended: p.recommended || false,
        likes: p.likes || 0, views: p.views || 0,
        createTime: p.createTime
      })) }
    }

    if (action === 'removePoemsFromColumn' && event.columnId && event.poemIds) {
      // 将指定诗歌移出专栏（设为无专栏，可后续归入待分类）
      const poemIds = Array.isArray(event.poemIds) ? event.poemIds : [event.poemIds]
      const now = formatTime()
      for (const pid of poemIds) {
        await db.collection('poems').doc(pid).update({
          data: { columnId: '', columnName: '', updateTime: now }
        }).catch(() => {})
      }
      // 更新专栏计数
      await db.collection('poemColumns').doc(event.columnId).update({
        data: { poemCount: _.inc(-poemIds.length), updateTime: now }
      }).catch(() => {})
      return { success: true, data: { removedCount: poemIds.length } }
    }

    if (action === 'addPoemsToColumn' && event.columnId && event.poemIds) {
      // 将指定诗歌加入专栏
      const colRes = await db.collection('poemColumns').doc(event.columnId).get().catch(() => ({ data: null }))
      const colName = (colRes.data && colRes.data.name) || ''
      if (!colName) return { success: false, message: '专栏不存在' }
      const poemIds = Array.isArray(event.poemIds) ? event.poemIds : [event.poemIds]
      const now = formatTime()
      for (const pid of poemIds) {
        await db.collection('poems').doc(pid).update({
          data: { columnId: event.columnId, columnName: colName, updateTime: now }
        }).catch(() => {})
      }
      await db.collection('poemColumns').doc(event.columnId).update({
        data: { poemCount: _.inc(poemIds.length), updateTime: now }
      }).catch(() => {})
      return { success: true, data: { addedCount: poemIds.length } }
    }

    if (action === 'createPoemColumn') {
      const name = String(event.columnName || '').trim()
      if (!name) return { success: false, message: '请填写专栏名称' }
      const duplicate = await db.collection('poemColumns').where({ name }).limit(1).get()
      if ((duplicate.data || []).length) return { success: false, message: '专栏名称已存在' }
      const now = formatTime()
      await db.collection('poemColumns').add({
        data: {
          name,
          imageFileID: event.columnImageFileID || '',
          imageUrl: event.columnImageFileID || '',
          poemCount: 0,
          status: 'published',
          createTime: now,
          updateTime: now
        }
      })
      return { success: true }
    }

    if (action === 'updatePoemColumn' && event.columnId) {
      const colId = event.columnId
      const now = formatTime()
      const updateData = { updateTime: now }
      if (event.columnName !== undefined && String(event.columnName).trim()) {
        updateData.name = String(event.columnName).trim()
      }
      if (event.columnImageFileID !== undefined) {
        updateData.imageFileID = event.columnImageFileID
        updateData.imageUrl = event.columnImageFileID
      }
      await db.collection('poemColumns').doc(colId).update({ data: updateData })
      // 同步更新该专栏下所有诗歌的 columnName
      if (updateData.name) {
        await db.collection('poems').where({ columnId: colId }).update({
          data: { columnName: updateData.name, updateTime: now }
        }).catch(() => {})
      }
      return { success: true }
    }

    if (action === 'deletePoemColumn' && event.columnId) {
      // 先查找或创建"待分类"专栏
      let defaultCol = await db.collection('poemColumns').where({ name: '待分类' }).limit(1).get()
      let defaultColumn = (defaultCol.data || [])[0]
      if (!defaultColumn) {
        const now = formatTime()
        const result = await db.collection('poemColumns').add({
          data: { name: '待分类', imageFileID: '', imageUrl: '', poemCount: 0, status: 'published', createTime: now, updateTime: now }
        })
        const colRes = await db.collection('poemColumns').doc(result._id).get()
        defaultColumn = colRes.data
      }
      // 将该专栏下的诗歌移动到"待分类"
      if (defaultColumn) {
        const poemsInCol = await db.collection('poems').where({ columnId: event.columnId }).get()
        for (const poem of (poemsInCol.data || [])) {
          await db.collection('poems').doc(poem._id).update({
            data: { columnId: defaultColumn._id, columnName: '待分类', updateTime: formatTime() }
          }).catch(() => {})
        }
        if ((poemsInCol.data || []).length > 0) {
          await db.collection('poemColumns').doc(defaultColumn._id).update({
            data: { poemCount: _.inc((poemsInCol.data || []).length), updateTime: formatTime() }
          }).catch(() => {})
        }
      }
      // 删除专栏
      await db.collection('poemColumns').doc(event.columnId).remove()
      return { success: true }
    }

    if (action === 'initDefaultColumn') {
      await ensureCollection('poemColumns')
      const defaultName = '待分类'
      let colRes = await db.collection('poemColumns').where({ name: defaultName }).limit(1).get()
      let defaultColumn = (colRes.data || [])[0]
      if (!defaultColumn) {
        const now = formatTime()
        const result = await db.collection('poemColumns').add({
          data: { name: defaultName, imageFileID: '', imageUrl: '', poemCount: 0, status: 'published', createTime: now, updateTime: now }
        })
        colRes = await db.collection('poemColumns').doc(result._id).get()
        defaultColumn = colRes.data
      }
      if (!defaultColumn) return { success: false, message: '创建待分类专栏失败' }
      const unclassified1 = await db.collection('poems').where({ columnId: _.exists(false) }).get()
      const unclassified2 = await db.collection('poems').where({ columnId: '' }).get()
      const unclassified = { data: [...(unclassified1.data || []), ...(unclassified2.data || [])] }
      let count = 0
      for (const poem of (unclassified.data || [])) {
        await db.collection('poems').doc(poem._id).update({ data: { columnId: defaultColumn._id, columnName: defaultColumn.name, updateTime: formatTime() } })
        count++
      }
      await db.collection('poemColumns').doc(defaultColumn._id).update({ data: { poemCount: _.inc(count), updateTime: formatTime() } })
      return { success: true, data: { columnId: defaultColumn._id, columnName: defaultColumn.name, movedCount: count } }
    }

    if (action === 'create') {
      const now = new Date()
      const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
      let columnName = ''
      if (columnId) {
        const colRes = await db.collection('poemColumns').doc(columnId).get().catch(() => ({ data: null }))
        columnName = (colRes.data && colRes.data.name) || ''
      }
      await db.collection('poems').add({
        data: {
          title, author, grade, age: normalizeAge(age),
          teacher: teacher || '', theme, content,
          imageUrl: imageUrl || '',
          columnId: columnId || '',
          columnName,
          likes: 0, views: 0,
          recommended: recommended || false,
          status: status || 'published',
          createTime: timeStr,
          updateTime: timeStr
        }
      })
      if (columnId) {
        await db.collection('poemColumns').doc(columnId).update({
          data: { poemCount: _.inc(1), updateTime: formatTime() }
        }).catch(() => {})
      }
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

      // 获取当前诗歌信息，用于判断 columnId 变化
      const oldPoem = await db.collection('poems').doc(poemId).get().catch(() => ({ data: null }))
      const oldColumnId = oldPoem.data && oldPoem.data.columnId

      if (columnId !== undefined) {
        const colRes = await db.collection('poemColumns').doc(columnId).get().catch(() => ({ data: null }))
        const colName = (colRes.data && colRes.data.name) || ''
        updateData.columnId = columnId
        updateData.columnName = colName

        // 如果专栏改变了，更新新旧专栏的计数
        if (oldColumnId && oldColumnId !== columnId) {
          await db.collection('poemColumns').doc(oldColumnId).update({
            data: { poemCount: _.inc(-1), updateTime: formatTime() }
          }).catch(() => {})
          await db.collection('poemColumns').doc(columnId).update({
            data: { poemCount: _.inc(1), updateTime: formatTime() }
          }).catch(() => {})
        } else if (!oldColumnId) {
          // 之前没有专栏，现在设置了专栏
          await db.collection('poemColumns').doc(columnId).update({
            data: { poemCount: _.inc(1), updateTime: formatTime() }
          }).catch(() => {})
        }
      } else if (oldColumnId && oldColumnId !== '' && (columnId === '' || columnId === null)) {
        // 清除了专栏
        updateData.columnId = ''
        updateData.columnName = ''
        await db.collection('poemColumns').doc(oldColumnId).update({
          data: { poemCount: _.inc(-1), updateTime: formatTime() }
        }).catch(() => {})
      }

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
      const delPoem = await db.collection('poems').doc(poemId).get().catch(() => ({ data: null }))
      await db.collection('poems').doc(poemId).remove()
      // 同时删除关联评论
      await db.collection('comments').where({ poemId }).remove()
      // 更新专栏计数
      const delColId = delPoem.data && delPoem.data.columnId
      if (delColId) {
        await db.collection('poemColumns').doc(delColId).update({
          data: { poemCount: _.inc(-1), updateTime: formatTime() }
        }).catch(() => {})
      }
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
