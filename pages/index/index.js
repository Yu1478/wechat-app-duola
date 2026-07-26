// pages/index/index.js
const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    searchKeyword: '',
    topPoems: [],
    latestPoems: [],
    themes: ['自然', '想象', '生活', '成长', '书与学习', '其他'],
    loading: true,
    searchFocus: false
  },
  onLoad() {
    this.loadTopPoems()
    this.loadLatestPoems()
  },
  onShow() {
    this.loadTopPoems()
    if (this.data.latestPoems.length > 0) {
      this.loadLatestPoems()
    }
  },
  loadTopPoems() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: { action: 'hot', limit: 3 }
    }).then(res => {
      if (res.result && res.result.data) {
        const rankedPoems = res.result.data.filter(item => Number(item.likes || 0) > 0)
        this.setData({ topPoems: rankedPoems })
      }
    }).catch(() => {})
  },
  loadLatestPoems() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: { action: 'latest', limit: 5 }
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
  onSearchFocus() {
    this.setData({ searchFocus: true })
  },
  onSearchBlur() {
    this.setData({ searchFocus: false })
  },
  onSearch() {
    const keyword = this.data.searchKeyword.trim()
    if (!keyword) return
    wx.switchTab({
      url: '/pages/square/square',
      success() {
        const pages = getCurrentPages()
        const squarePage = pages[pages.length - 1]
        if (squarePage && squarePage.onSearchFromHome) {
          squarePage.onSearchFromHome(keyword)
        }
      }
    })
  },
  onClearSearch() {
    this.setData({ searchKeyword: '' })
  },
  onPoemTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },
  filterByTheme(e) {
    const theme = e.currentTarget.dataset.theme
    // tabBar 页面之间必须用 switchTab
    wx.switchTab({
      url: '/pages/square/square',
      success() {
        // 跳转后通过全局变量传递筛选条件
        getApp().globalData.filterTheme = theme
        // 通知广场页刷新
        const pages = getCurrentPages()
        const squarePage = pages[pages.length - 1]
        if (squarePage && squarePage.onFilterFromHome) {
          squarePage.onFilterFromHome(theme)
        }
      },
      fail(err) { console.error('跳转失败:', err) }
    })
  },
  goSquare() {
    wx.switchTab({ url: '/pages/square/square' })
  }
})
