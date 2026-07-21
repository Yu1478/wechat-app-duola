// pages/detail/detail.js
const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    poem: null,
    liked: false,
    commentText: '',
    comments: [],
    loading: true,
    submitting: false
  },
  onLoad(options) {
    const id = options.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    this.loadPoemDetail(id)
  },
  loadPoemDetail(id) {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoemDetail',
      data: { poemId: id }
    }).then(res => {
      if (res.result && res.result.data) {
        const poem = res.result.data
        this.setData({ poem, loading: false })
        const likedList = app.globalData.likedPoems || []
        this.setData({ liked: likedList.includes(id) })
        this.incrementView(id)
      } else {
        this.setData({ loading: false })
        wx.showToast({ title: '诗歌不存在', icon: 'none' })
      }
    }).catch(() => {
      this.setData({ loading: false })
    })
  },
  incrementView(id) {
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({
        name: 'getPoems',
        data: { action: 'incrementView', poemId: id }
      })
    } catch(e) {}
  },
  toggleLike() {
    const { poem, liked } = this.data
    if (!poem) return

    const likedList = app.globalData.likedPoems || []
    let newLiked = !liked
    let newLikes = poem.likes || 0

    if (newLiked) {
      newLikes++
      likedList.push(poem._id)
    } else {
      newLikes = Math.max(0, newLikes - 1)
      const idx = likedList.indexOf(poem._id)
      if (idx > -1) likedList.splice(idx, 1)
    }

    app.globalData.likedPoems = likedList
    wx.setStorageSync('likedPoems', likedList)

    this.setData({
      liked: newLiked,
      'poem.likes': newLikes
    })

    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({
        name: 'likePoem',
        data: { poemId: poem._id, liked: newLiked }
      }).catch(() => {})
    } catch(e) {}
  },
  onCommentInput(e) {
    this.setData({ commentText: e.detail.value })
  },
  submitComment() {
    const { commentText, poem } = this.data
    if (!commentText.trim()) {
      wx.showToast({ title: '请输入评论内容', icon: 'none' })
      return
    }
    if (!poem) return

    this.setData({ submitting: true })

    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({
        name: 'addComment',
        data: { poemId: poem._id, content: commentText.trim() }
      }).then(res => {
        this.setData({ submitting: false, commentText: '' })
        wx.showToast({
          title: '提交成功，等待审核',
          icon: 'none',
          duration: 2000
        })
      }).catch(() => {
        this.setData({ submitting: false })
        wx.showToast({ title: '提交失败', icon: 'none' })
      })
    } catch(e) {
      this.setData({ submitting: false })
      wx.showToast({ title: '请开通云开发后使用评论功能', icon: 'none' })
    }
  },
  onShareAppMessage() {
    const poem = this.data.poem
    if (!poem) return {}
    return {
      title: `${poem.title} - ${poem.author}`,
      path: `/pages/detail/detail?id=${poem._id}`
    }
  },
  onShareTimeline() {
    const poem = this.data.poem
    if (!poem) return {}
    return {
      title: `${poem.title} - ${poem.author}`
    }
  }
})
