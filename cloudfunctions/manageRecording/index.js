const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { action, recordingId, liked } = event
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID

  if (!recordingId) return { success: false, message: 'missing recordingId' }

  try {
    if (action === 'like') {
      await db.collection('recordings').doc(recordingId).update({
        data: { likes: _.inc(liked ? 1 : -1), updateTime: new Date().toISOString() }
      })
      return { success: true }
    }

    if (action === 'deleteOwn') {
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

    return { success: false, message: 'unknown action' }
  } catch (err) {
    console.error(err)
    return { success: false, message: err.message }
  }
}
