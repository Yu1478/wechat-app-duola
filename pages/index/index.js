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
        this.setData({ topPoems: res.result.data })
      }
    }).catch(() => {})
  },
  loadLatestPoems() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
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
  onSearchFocus() {
    this.setData({ searchFocus: true })
  },
  onSearchBlur() {
    this.setData({ searchFocus: false })
  },
  onSearch() {
    const keyword = this.data.searchKeyword.trim()
    if (!keyword) return
    wx.navigateTo({
      url: `/pages/square/square?keyword=${encodeURIComponent(keyword)}`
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
    const url = `/pages/square/square?theme=${encodeURIComponent(theme)}`
    // 先尝试 navigateTo，失败则 redirectTo
    wx.navigateTo({
      url,
      fail() {
        wx.redirectTo({ url, fail(err) {
          wx.showModal({ title: '跳转失败', content: '请检查 square 页面是否存在', showCancel: false })
          console.error('跳转失败:', err)
        }})
      }
    })
  }
})
