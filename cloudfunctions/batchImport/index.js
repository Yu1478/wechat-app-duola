// 云函数：批量导入诗歌
// 预留接口 - 接收JSON数组批量写入数据库
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const { requireAdmin } = require('./adminAuth')

function normalizeAge(value) {
  const age = parseInt(value, 10)
  return Number.isFinite(age) && age > 0 ? age : ''
}

function readAge(poem) {
  return normalizeAge(poem.age || poem['年龄'] || poem.authorAge)
}

exports.main = async (event, context) => {
  const { poems } = event

  try {
    await requireAdmin(event, 'poemCreate')
  } catch (err) {
    return { success: false, message: err.message }
  }

  if (!poems || !Array.isArray(poems) || poems.length === 0) {
    return { success: false, message: '请提供诗歌数据数组' }
  }

  let successCount = 0
  let failCount = 0
  const errors = []

  // 批量写入，每次最多20条
  const MAX_BATCH = 20
  const batches = []
  for (let i = 0; i < poems.length; i += MAX_BATCH) {
    batches.push(poems.slice(i, i + MAX_BATCH))
  }

  for (const batch of batches) {
    try {
      const tasks = batch.map(async (poem) => {
        try {
          const now = new Date()
          const timeStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')} ${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`
          await db.collection('poems').add({
            data: {
              title: poem.title || '未命名',
              author: poem.author || '佚名',
              grade: poem.grade || '四年级',
              age: readAge(poem),
              teacher: poem.teacher || '',
              theme: poem.theme || '其他',
              content: poem.content || '',
              imageUrl: poem.imageUrl || '',
              likes: 0,
              views: 0,
              recommended: poem.recommended || false,
              status: 'published',
              createTime: timeStr,
              updateTime: timeStr
            }
          })
          successCount++
        } catch (e) {
          failCount++
          errors.push({ title: poem.title, error: e.message })
        }
      })
      await Promise.all(tasks)
    } catch (e) {
      failCount += batch.length
      errors.push({ batchError: e.message })
    }
  }

  return {
    success: true,
    total: poems.length,
    successCount,
    failCount,
    errors: errors.slice(0, 10) // 最多返回10条错误
  }
}
