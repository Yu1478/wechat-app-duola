const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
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

exports.main = async (event, context) => {
  const { poemId, fileID, duration } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!poemId || !fileID) return { success: false, message: 'missing required fields' }

  try {
    const nickname = String(event.nickname || '小诗人').trim() || '小诗人'
    const now = formatTime()
    const record = {
      poemId,
      fileID,
      nickname,
      openid,
      duration: Number(duration) || 0,
      likes: 0,
      status: 'approved',
      createTime: now,
      updateTime: now
    }
    const res = await addRecording(record)
    return {
      success: true,
      data: {
        _id: res._id,
        ...record,
        isMine: true
      }
    }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.errMsg || err.message || String(err) }
  }
}
