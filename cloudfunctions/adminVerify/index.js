// 云函数：管理员登录验证
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event) => {
  const { password } = event
  try {
    const res = await db.collection('admins')
      .where({ password })
      .limit(1)
      .get()
    if (res.data.length === 0) {
      return { success: false, message: '密码错误' }
    }
    const admin = res.data[0]
    return {
      success: true,
      role: admin.role || 'admin',
      name: admin.name || '管理员'
    }
  } catch (err) {
    return { success: false, message: err.message }
  }
}
