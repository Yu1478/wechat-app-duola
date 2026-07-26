const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    artworkId: '',
    artwork: null,
    loading: true,
    liked: false
  },
  onLoad(options) {
    const id = options.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    this.setData({ artworkId: id })
    this.loadArtworkDetail(id)
  },
  loadArtworkDetail(id) {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getArtworkDetail',
      data: { artworkId: id }
    }).then(res => {
      const artwork = res.result && res.result.data ? res.result.data : null
      if (!artwork) {
        this.setData({ loading: false })
        wx.showToast({ title: '作品不存在', icon: 'none' })
        return
      }
      this.setData({
        artwork,
        loading: false,
        liked: app.isArtworkLiked ? app.isArtworkLiked(id) : (app.globalData.likedArtworks || []).includes(id)
      })
      this.incrementView(id)
    }).catch(() => {
      this.setData({ loading: false })
    })
  },
  incrementView(id) {
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'getArtworks', data: { action: 'incrementView', artworkId: id } })
    } catch (e) {}
  },
  toggleLike() {
    const artwork = this.data.artwork
    if (!artwork) return
    const nextLiked = app.toggleArtworkLike ? app.toggleArtworkLike(artwork._id) : !this.data.liked
    const nextLikes = Math.max(0, Number(artwork.likes || 0) + (nextLiked ? 1 : -1))
    this.setData({
      liked: nextLiked,
      'artwork.likes': nextLikes
    })
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'getArtworks', data: { action: 'like', artworkId: artwork._id, liked: nextLiked } })
    } catch (e) {}
  },
  previewImage() {
    const artwork = this.data.artwork
    const url = artwork && (artwork.imageUrl || artwork.imageFileID)
    if (!url) return
    wx.previewImage({ urls: [url], current: url })
  },
  onShareAppMessage() {
    const artwork = this.data.artwork
    if (!artwork) return {}
    return { title: `${artwork.title} - ${artwork.author}`, path: `/pages/artwork-detail/artwork-detail?id=${artwork._id}` }
  },
  onShareTimeline() {
    const artwork = this.data.artwork
    if (!artwork) return {}
    return { title: `${artwork.title} - ${artwork.author}` }
  }
})
