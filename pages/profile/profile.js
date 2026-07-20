// pages/profile/profile.js
const app = getApp()

Page({
  data: {
    nickname: '小诗人',
    avatarUrl: '',
    likedCount: 0,
    commentedCount: 0,
    tapCount: 0,
    showEntryHint: false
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
      avatarUrl,
      tapCount: 0
    })
  },
  onTitleTap() {
    let count = this.data.tapCount + 1
    this.setData({ tapCount: count })
    if (count >= 5) {
      this.setData({ tapCount: 0 })
      wx.navigateTo({ url: '/pages/admin/login' })
    }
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
  onViewLiked() {
    // 显示点赞过的诗歌 (通过全局数据查询)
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
