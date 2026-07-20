// pages/index/index.js
const app = getApp()

Page({
  data: {
    searchKeyword: '',
    bannerPoems: [],
    latestPoems: [],
    grades: ['四年级', '五年级', '六年级'],
    themes: ['自然', '想象', '生活', '成长', '书与学习', '其他'],
    currentBanner: 0,
    loading: true
  },
  onLoad() {
    this.loadBannerPoems()
    this.loadLatestPoems()
  },
  onShow() {
    if (this.data.latestPoems.length > 0) {
      this.loadLatestPoems()
    }
  },
  loadBannerPoems() {
    wx.cloud.callFunction({
      name: 'getPoems',
      data: { action: 'recommended', limit: 5 }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ bannerPoems: res.result.data })
      }
    })
  },
  loadLatestPoems() {
    wx.cloud.callFunction({
      name: 'getPoems',
      data: { action: 'latest', limit: 10 }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ latestPoems: res.result.data, loading: false })
      } else {
        this.setData({ loading: false })
      }
    }).catch(() => {
      this.setData({ loading: false })
    })
  },
  onSearchInput(e) {
    this.setData({ searchKeyword: e.detail.value })
  },
  onSearch() {
    const keyword = this.data.searchKeyword.trim()
    if (!keyword) return
    wx.navigateTo({
      url: `/pages/square/square?keyword=${encodeURIComponent(keyword)}`
    })
  },
  onBannerChange(e) {
    this.setData({ currentBanner: e.detail.current })
  },
  onBannerTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },
  filterByGrade(e) {
    const grade = e.currentTarget.dataset.grade
    wx.navigateTo({
      url: `/pages/square/square?grade=${encodeURIComponent(grade)}`
    })
  },
  filterByTheme(e) {
    const theme = e.currentTarget.dataset.theme
    wx.navigateTo({
      url: `/pages/square/square?theme=${encodeURIComponent(theme)}`
    })
  }
})
