App({
  globalData: {
    poems: [],
    userInfo: {
      nickname: '游客',
      avatar: '/images/default-avatar.png'
    },
    likedPoems: [],
    likedArtworks: [],
    likedRecordings: [],
    myComments: [],
    myRecordings: [],
    bgSubmissions: [],
    engagementResetAt: 0,
    engagementChangedAt: 0,
    adminLoggedIn: false,
    cloudReady: false,
    filterTheme: '',
    filterArtworkTheme: '',
    filterArtworkColumn: null
  },

  onLaunch() {
    this.loadLikedPoems()
    this.loadLikedArtworks()
    this.loadLikedRecordings()
    this.loadMyComments()
    this.loadMyRecordings()
    this.loadBgSubmissions()
    this.initCloud()
  },

  initCloud() {
    if (!wx.cloud) {
      console.log('当前环境不支持云开发，使用本地数据')
      return
    }
    try {
      wx.cloud.init({
        env: 'cloud1-d6g09xgogc2c9f940',
        traceUser: true
      })
      this.globalData.cloudReady = true
    } catch (e) {
      console.log('云开发初始化失败，使用本地数据', e)
    }
  },

  loadLikedPoems() {
    const liked = wx.getStorageSync('likedPoems') || []
    this.globalData.likedPoems = liked
  },

  loadLikedArtworks() {
    const liked = wx.getStorageSync('likedArtworks') || []
    this.globalData.likedArtworks = liked
  },

  loadMyComments() {
    const comments = wx.getStorageSync('myComments') || []
    this.globalData.myComments = comments
  },

  loadLikedRecordings() {
    const liked = wx.getStorageSync('likedRecordings') || []
    this.globalData.likedRecordings = liked
  },

  loadMyRecordings() {
    const recordings = wx.getStorageSync('myRecordings') || []
    this.globalData.myRecordings = recordings
  },

  loadBgSubmissions() {
    const submissions = wx.getStorageSync('bgSubmissions') || []
    this.globalData.bgSubmissions = submissions
  },

  saveLikedPoems() {
    wx.setStorageSync('likedPoems', this.globalData.likedPoems)
  },

  saveLikedArtworks() {
    wx.setStorageSync('likedArtworks', this.globalData.likedArtworks)
  },

  saveMyComments() {
    wx.setStorageSync('myComments', this.globalData.myComments)
  },

  getCommentOwnerToken() {
    let token = wx.getStorageSync('commentOwnerToken')
    if (!token) {
      token = `cot_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`
      wx.setStorageSync('commentOwnerToken', token)
    }
    return token
  },

  saveLikedRecordings() {
    wx.setStorageSync('likedRecordings', this.globalData.likedRecordings)
  },

  saveMyRecordings() {
    wx.setStorageSync('myRecordings', this.globalData.myRecordings)
  },

  saveBgSubmissions() {
    wx.setStorageSync('bgSubmissions', this.globalData.bgSubmissions)
  },

  upsertBgSubmission(submission) {
    const submissions = this.globalData.bgSubmissions || []
    const next = submissions.filter(item => item.poemId !== submission.poemId)
    next.unshift(submission)
    this.globalData.bgSubmissions = next
    this.saveBgSubmissions()
  },

  getBgSubmission(poemId) {
    const submissions = this.globalData.bgSubmissions || wx.getStorageSync('bgSubmissions') || []
    return submissions.find(item => item.poemId === poemId)
  },

  toggleLike(poemId) {
    const liked = this.globalData.likedPoems
    const idx = liked.indexOf(poemId)
    if (idx > -1) {
      liked.splice(idx, 1)
      this.saveLikedPoems()
      return false
    } else {
      liked.push(poemId)
      this.saveLikedPoems()
      return true
    }
  },

  isLiked(poemId) {
    return this.globalData.likedPoems.indexOf(poemId) > -1
  },

  toggleArtworkLike(artworkId) {
    const liked = this.globalData.likedArtworks
    const idx = liked.indexOf(artworkId)
    if (idx > -1) {
      liked.splice(idx, 1)
      this.saveLikedArtworks()
      return false
    }
    liked.push(artworkId)
    this.saveLikedArtworks()
    return true
  },

  isArtworkLiked(artworkId) {
    return this.globalData.likedArtworks.indexOf(artworkId) > -1
  },

  addMyComment(comment) {
    const exists = this.globalData.myComments.some(item => item._id === comment._id)
    if (exists) return
    this.globalData.myComments.unshift(comment)
    this.saveMyComments()
  },

  removeMyComment(commentId) {
    this.globalData.myComments = (this.globalData.myComments || []).filter(item => item._id !== commentId)
    this.saveMyComments()
  },

  addMyRecording(recording) {
    const exists = this.globalData.myRecordings.some(item => item._id === recording._id)
    if (exists) return
    this.globalData.myRecordings.unshift(recording)
    this.saveMyRecordings()
  },

  removeMyRecording(recordingId) {
    this.globalData.myRecordings = (this.globalData.myRecordings || []).filter(item => item._id !== recordingId)
    this.saveMyRecordings()
  },

  onShareAppMessage() {
    return {
      title: '朵腊有棵树 - 孩子们的诗画世界',
      path: '/pages/index/index'
    }
  }
})
