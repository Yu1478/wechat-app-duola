// pages/profile/profile.js
const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    nickname: '小诗人',
    avatarUrl: '',
    likedCount: 0,
    commentedCount: 0,
    myComments: [],
    recentComments: [],
    likedPoems: [],
    activeList: ''
  },
  onShow() {
    const liked = app.globalData.likedPoems || []
    const comments = app.globalData.myComments || []
    const nickname = wx.getStorageSync('userNickname') || '小诗人'
    const avatarUrl = wx.getStorageSync('userAvatar') || ''
    this.setData({
      likedCount: liked.length,
      commentedCount: comments.length,
      myComments: comments,
      recentComments: comments.slice(0, 3),
      nickname,
      avatarUrl
    })
    this.loadLikedPoems(liked)
  },
  loadLikedPoems(likedIds) {
    if (!likedIds || likedIds.length === 0) {
      this.setData({ likedPoems: [] })
      return
    }
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: { action: 'all', limit: 200 }
    }).then(res => {
      const poems = res.result && res.result.data ? res.result.data : []
      this.setData({
        likedPoems: poems.filter(item => likedIds.includes(item._id))
      })
    }).catch(() => this.setData({ likedPoems: [] }))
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
      placeholderText: '',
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
    this.setData({ activeList: this.data.activeList === 'liked' ? '' : 'liked' })
  },
  onViewComments() {
    this.setData({ activeList: this.data.activeList === 'comments' ? '' : 'comments' })
  },
  goSquare() {
    wx.switchTab({ url: '/pages/square/square' })
  },
  onCommentTap(e) {
    const poemId = e.currentTarget.dataset.id
    if (poemId) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${poemId}` })
    }
  },
  onLikedPoemTap(e) {
    const poemId = e.currentTarget.dataset.id
    if (poemId) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${poemId}` })
    }
  }
})
