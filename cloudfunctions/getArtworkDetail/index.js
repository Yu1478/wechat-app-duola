const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { artworkId } = event
  if (!artworkId) return { data: null }
  try {
    const res = await db.collection('artworks').doc(artworkId).get()
    const data = res.data || null
    if (data && (data.status || 'published') !== 'published') return { data: null }
    return { data }
  } catch (err) {
    return { data: null }
  }
}
