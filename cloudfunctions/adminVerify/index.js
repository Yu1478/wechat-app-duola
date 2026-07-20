// 云函数：管理员密码验证
const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  const { password } = event
  try {
    const res = await db.collection('admins').limit(1).get()
    if (res.data.length === 0) {
      return { success: false, message: '未配置管理员' }
    }
    const admin = res.data[0]
    // 使用 bcryptjs 进行密码验证（如果已安装）
    // 简单比对，建议上线前使用 bcryptjs
    if (admin.password === password) {
      return { success: true }
    }
    return { success: false, message: '密码错误' }
  } catch (err) {
    console.error(err)
    return { success: false, message: '验证失败' }
  }
}
