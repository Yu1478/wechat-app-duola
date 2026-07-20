// pages/detail/detail.js
const app = getApp()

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
    this.loadComments(id)
  },
  loadPoemDetail(id) {
    wx.cloud.callFunction({
      name: 'getPoemDetail',
      data: { poemId: id }
    }).then(res => {
      if (res.result && res.result.data) {
        const poem = res.result.data
        this.setData({ poem, loading: false })
        // 检查本地点赞状态
        const likedList = app.globalData.likedPoems || []
        this.setData({ liked: likedList.includes(id) })
        // 更新浏览量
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
      wx.cloud.callFunction({
        name: 'getPoems',
        data: { action: 'incrementView', poemId: id }
      })
    } catch(e) {}
  },
  loadComments(poemId) {
    wx.cloud.callFunction({
      name: 'getComments',
      data: { poemId }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ comments: res.result.data })
      }
    })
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

    // 同步到云
    wx.cloud.callFunction({
      name: 'likePoem',
      data: { poemId: poem._id, liked: newLiked }
    }).catch(() => {})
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

    wx.cloud.callFunction({
      name: 'addComment',
      data: {
        poemId: poem._id,
        content: commentText.trim()
      }
    }).then(res => {
      this.setData({ submitting: false, commentText: '' })
      if (res.result && res.result.success) {
        wx.showToast({
          title: '提交成功，等待审核',
          icon: 'none',
          duration: 2000
        })
      } else {
        wx.showToast({ title: '提交失败', icon: 'none' })
      }
    }).catch(() => {
      this.setData({ submitting: false })
      wx.showToast({ title: '提交失败', icon: 'none' })
    })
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
