// pages/profile/profile.js
const app = getApp()

Page({
  data: {
    nickname: '小诗人',
    avatarUrl: '',
    likedCount: 0,
    commentedCount: 0
  },
  onShow() {
    const liked = app.globalData.likedPoems || []
    const comments = app.globalData.myComments || []
    const nickname = wx.getStorageSync('userNickname') || '小诗人'
    const avatarUrl = wx.getStorageSync('userAvatar') || ''
    this.setData({
      likedCount: liked.length,
      commentedCount: comments.length,
      nickname,
      avatarUrl
    })
  },
  onEditProfile() {
    wx.showModal({
      title: '修改昵称',
      content: '请输入你的昵称',
      editable: true,
      placeholderText: this.data.nickname,
      success: (res) => {
        if (res.confirm && res.content) {
          wx.setStorageSync('userNickname', res.content)
          this.setData({ nickname: res.content })
          wx.showToast({ title: '昵称已更新', icon: 'success' })
        }
      }
    })
  },
  onAdminEntry() {
    wx.showModal({
      title: '管理员登录',
      content: '请输入管理员密码',
      editable: true,
      placeholderText: '请输入密码',
      success: (res) => {
        if (res.confirm && res.content) {
          const password = res.content.trim()
          if (!password) {
            wx.showToast({ title: '请输入密码', icon: 'none' })
            return
          }
          wx.showLoading({ title: '验证中...' })
          wx.cloud.callFunction({
            name: 'adminVerify',
            data: { password }
          }).then(r => {
            wx.hideLoading()
            if (r.result && r.result.success) {
              wx.setStorageSync('adminRole', r.result.role)
              wx.setStorageSync('adminName', r.result.name)
              wx.navigateTo({ url: '/pages/admin/admin' })
            } else {
              wx.showToast({ title: '密码错误', icon: 'none' })
            }
          }).catch(() => {
            wx.hideLoading()
            wx.showToast({ title: '验证失败，请检查云开发', icon: 'none' })
          })
        }
      }
    })
  },
  onViewLiked() {
    const likedIds = app.globalData.likedPoems || []
    if (likedIds.length === 0) {
      wx.showToast({ title: '还没有点赞过诗歌', icon: 'none' })
      return
    }
    wx.navigateTo({
      url: `/pages/square/square?keyword=&likedIds=${likedIds.join(',')}`
    })
  },
  onViewComments() {
    const comments = app.globalData.myComments || []
    if (comments.length === 0) {
      wx.showToast({ title: '还没有发表过评论', icon: 'none' })
      return
    }
    wx.showModal({
      title: '我的评论',
      content: `共 ${comments.length} 条评论`,
      showCancel: false
    })
  }
})
