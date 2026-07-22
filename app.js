App({
  globalData: {
    poems: [],
    userInfo: {
      nickname: '游客',
      avatar: '/images/default-avatar.png'
    },
    likedPoems: [],
    adminLoggedIn: false,
    cloudReady: false,
    filterTheme: ''
  },

  onLaunch() {
    this.loadLikedPoems()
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

  saveLikedPoems() {
    wx.setStorageSync('likedPoems', this.globalData.likedPoems)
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

  onShareAppMessage() {
    return {
      title: '朵腊有棵树 - 孩子们的诗歌世界',
      path: '/pages/index/index'
    }
  }
})
