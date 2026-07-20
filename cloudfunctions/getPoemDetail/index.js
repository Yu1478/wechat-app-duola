// 云函数：获取诗歌详情
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { poemId } = event
  if (!poemId) return { data: null }

  try {
    const res = await db.collection('poems').doc(poemId).get()
    if (!res.data) return { data: null }

    const poem = {
      _id: res.data._id,
      title: res.data.title,
      author: res.data.author,
      grade: res.data.grade,
      age: res.data.age || 0,
      teacher: res.data.teacher || '',
      theme: res.data.theme,
      content: res.data.content,
      imageUrl: res.data.imageUrl || '',
      likes: res.data.likes || 0,
      views: res.data.views || 0,
      createTime: res.data.createTime
    }

    return { data: poem }
  } catch (err) {
    console.error(err)
    return { data: null }
  }
}
