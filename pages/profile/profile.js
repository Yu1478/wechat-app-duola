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
    activeList: '',
    showAdminLogin: false,
    adminLoginLoading: false,
    adminLoginForm: { username: '', password: '' }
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
    this.setData({
      showAdminLogin: true,
      adminLoginLoading: false,
      adminLoginForm: { username: '', password: '' }
    })
  },
  onAdminLoginInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`adminLoginForm.${field}`]: e.detail.value })
  },
  onAdminLoginCancel() {
    if (this.data.adminLoginLoading) return
    this.setData({ showAdminLogin: false })
  },
  onAdminLoginSubmit() {
    const username = String(this.data.adminLoginForm.username || '').trim()
    const password = String(this.data.adminLoginForm.password || '')
    if (!username || !password) {
      wx.showToast({ title: '请输入账号和密码', icon: 'none' })
      return
    }
    if (this.data.adminLoginLoading) return
    this.setData({ adminLoginLoading: true })
    wx.cloud.callFunction({
      name: 'adminVerify',
      data: { username, password }
    }).then(r => {
      const result = r.result || {}
      if (!result.success) {
        wx.showToast({ title: result.message || '账号或密码错误', icon: 'none' })
        return
      }
      wx.setStorageSync('adminToken', result.token)
      wx.setStorageSync('adminId', result.adminId)
      wx.setStorageSync('adminUsername', result.username)
      wx.setStorageSync('adminRole', result.role)
      wx.setStorageSync('adminName', result.name)
      wx.setStorageSync('adminPermissions', result.permissions || {})
      this.setData({ showAdminLogin: false })
      wx.navigateTo({ url: '/pages/admin/admin' })
    }).catch(() => {
      wx.showToast({ title: '验证失败，请检查云开发', icon: 'none' })
    }).finally(() => {
      this.setData({ adminLoginLoading: false })
    })
  },
  onViewLiked() {
    this.setData({ activeList: this.data.activeList === 'liked' ? '' : 'liked' })
  },
  onViewComments() {
    this.setData({ activeList: this.data.activeList === 'comments' ? '' : 'comments' })
  },
  onLettersEntry() {
    wx.navigateTo({ url: '/pages/letters/letters' })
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
