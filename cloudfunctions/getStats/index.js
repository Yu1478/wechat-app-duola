// 云函数：数据统计
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    // 诗歌总数
    const totalRes = await db.collection('poems').count()
    const totalPoems = totalRes.total

    // 各年级统计
    const grades = ['四年级', '五年级', '六年级']
    const gradeStats = {}
    for (const g of grades) {
      const res = await db.collection('poems').where({ grade: g }).count()
      gradeStats[g] = res.total
    }

    // 总点赞和总浏览（聚合计算）
    const poemsRes = await db.collection('poems').get()
    let totalLikes = 0
    let totalViews = 0
    poemsRes.data.forEach(p => {
      totalLikes += p.likes || 0
      totalViews += p.views || 0
    })

    // 待审评论数
    const pendingRes = await db.collection('comments').where({ status: 'pending' }).count()

    return {
      totalPoems,
      totalLikes,
      totalViews,
      pendingComments: pendingRes.total,
      gradeStats
    }
  } catch (err) {
    console.error(err)
    return {
      totalPoems: 0,
      totalLikes: 0,
      totalViews: 0,
      pendingComments: 0,
      gradeStats: {}
    }
  }
}
