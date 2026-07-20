const cloudUtil = require('./utils/cloud');

App({
  globalData: {
    poems: [],
    userInfo: {
      nickname: '游客',
      avatar: '/images/default-avatar.png'
    },
    likedPoems: [],    // 本地已点赞诗歌ID列表
    adminLoggedIn: false
  },

  onLaunch() {
    // 初始化云环境
    cloudUtil.init();
    // 加载本地点赞记录
    this.loadLikedPoems();
  },

  loadLikedPoems() {
    const liked = wx.getStorageSync('likedPoems') || [];
    this.globalData.likedPoems = liked;
  },

  saveLikedPoems() {
    wx.setStorageSync('likedPoems', this.globalData.likedPoems);
  },

  toggleLike(poemId) {
    const liked = this.globalData.likedPoems;
    const idx = liked.indexOf(poemId);
    if (idx > -1) {
      liked.splice(idx, 1);
      this.saveLikedPoems();
      return false;
    } else {
      liked.push(poemId);
      this.saveLikedPoems();
      return true;
    }
  },

  isLiked(poemId) {
    return this.globalData.likedPoems.indexOf(poemId) > -1;
  },

  // 分享默认配置
  onShareAppMessage() {
    return {
      title: '朵腊寄小诗歌海滩 - 孩子们的诗歌世界',
      path: '/pages/index/index'
    };
  }
});
