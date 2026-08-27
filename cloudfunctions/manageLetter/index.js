const cloud = require('wx-server-sdk')
const { requireLetterReviewer } = require('./adminAuth')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

function formatTime(date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function ensureCollection() {
  try {
    await db.collection('letters').limit(1).get()
  } catch (err) {
    const message = String(err && (err.errMsg || err.message || err))
    if (!/collection|not exist|DATABASE_COLLECTION_NOT_EXIST|does not exist/i.test(message)) throw err
    await db.createCollection('letters').catch(createErr => {
      const createMessage = String(createErr && (createErr.errMsg || createErr.message || createErr))
      if (!/already exist|existed|DATABASE_COLLECTION_ALREADY_EXIST/i.test(createMessage)) throw createErr
    })
  }
}

exports.main = async (event = {}) => {
  const action = event.action || 'listApproved'
  const openid = cloud.getWXContext().OPENID || ''
  try {
    await ensureCollection()

    if (action === 'listApproved') {
      const res = await db.collection('letters').where({ status: 'approved' }).orderBy('approvedAt', 'desc').limit(100).get()
      return { success: true, data: res.data || [] }
    }

    if (action === 'submit') {
      const title = String(event.title || '').trim()
      const author = String(event.author || '').trim()
      const content = String(event.content || '').trim()
      if (!title || !author || !content) return { success: false, message: '请填写标题、署名和正文' }
      if (title.length > 40 || author.length > 20 || content.length > 2000) return { success: false, message: '投稿内容超出字数限制' }
      const recent = await db.collection('letters').where({ openid, status: 'pending' }).orderBy('createTime', 'desc').limit(1).get().catch(() => ({ data: [] }))
      if (recent.data && recent.data[0] && Date.now() - Number(recent.data[0].createdAtMs || 0) < 30000) {
        return { success: false, message: '请稍后再提交，避免重复投稿' }
      }
      const now = formatTime()
      const result = await db.collection('letters').add({ data: {
        title, author, content, openid, status: 'pending', createTime: now, createdAtMs: Date.now(), updateTime: now
      } })
      return { success: true, data: { _id: result._id, title, author, content, status: 'pending', createTime: now } }
    }

    if (action === 'listPending' || action === 'review') {
      const { admin } = await requireLetterReviewer(event)
      if (action === 'listPending') {
        const res = await db.collection('letters').where({ status: 'pending' }).orderBy('createTime', 'desc').limit(200).get()
        return { success: true, data: res.data || [] }
      }
      const letterId = String(event.letterId || '').trim()
      const decision = event.decision === 'approve' ? 'approved' : event.decision === 'reject' ? 'rejected' : ''
      if (!letterId || !decision) return { success: false, message: '审核参数不完整' }
      const update = { status: decision, reviewedBy: admin.name || admin.username || '管理员', reviewedAt: formatTime(), updateTime: formatTime() }
      if (decision === 'approved') update.approvedAt = update.reviewedAt
      await db.collection('letters').doc(letterId).update({ data: update })
      return { success: true }
    }
    return { success: false, message: '未知操作' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message || '操作失败' }
  }
}
