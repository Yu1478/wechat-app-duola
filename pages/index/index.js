// pages/index/index.js
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    searchKeyword: '',
    topPoems: [],
    topArtworks: [],
    latestPoems: [],
    latestArtworks: [],
    artworkColumns: [],
    themes: ['自然', '想象', '生活', '成长', '书与学习', '其他'],
    poemColumns: [],
    artworkThemes: ['自然', '家乡', '校园', '人物', '想象', '节日', '其他'],
    rankScope: 'poem',
    latestScope: 'poem',
    searchScope: 'poem',
    loading: true,
    artworkLoading: true,
    searchFocus: false
  },
  onLoad() {
    this.loadTopPoems()
    this.loadTopArtworks()
    this.loadLatestPoems()
    this.loadLatestArtworks()
    this.loadArtworkColumns()
    this.loadPoemColumns()
  },
  onShow() {
    this.loadTopPoems()
    this.loadTopArtworks()
    if (this.data.latestPoems.length > 0) {
      this.loadLatestPoems()
    }
    if (this.data.latestArtworks.length > 0) {
      this.loadLatestArtworks()
    }
    this.loadArtworkColumns()
    this.loadPoemColumns()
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
  loadTopArtworks() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getArtworks',
      data: { action: 'hot', limit: 3 }
    }).then(res => {
      if (res.result && res.result.data) {
        const rankedArtworks = res.result.data.filter(item => Number(item.likes || 0) > 0)
        this.setData({ topArtworks: rankedArtworks })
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
  loadLatestArtworks() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getArtworks',
      data: { action: 'latest', limit: 3 }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ latestArtworks: res.result.data, artworkLoading: false })
      } else {
        this.setData({ artworkLoading: false })
      }
    }).catch(() => {
      this.setData({ artworkLoading: false })
    })
  },
  loadArtworkColumns() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getArtworks',
      data: { action: 'columns' }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ artworkColumns: res.result.data.slice(0, 4) })
      }
    }).catch(() => {})
  },
  loadPoemColumns() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: { action: 'columns' }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ poemColumns: res.result.data.slice(0, 4) })
      }
    }).catch(() => {})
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
    if (this.data.searchScope === 'artwork') {
      wx.switchTab({
        url: '/pages/artworks/artworks',
        success() {
          const pages = getCurrentPages()
          const artworksPage = pages[pages.length - 1]
          if (artworksPage && artworksPage.onSearchFromHome) {
            artworksPage.onSearchFromHome(keyword)
          }
        }
      })
      return
    }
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
  switchSearchScope(e) {
    const scope = e.currentTarget.dataset.scope
    if (scope) this.setData({ searchScope: scope })
  },
  switchRankScope(e) {
    const scope = e.currentTarget.dataset.scope
    if (scope) this.setData({ rankScope: scope })
  },
  switchLatestScope(e) {
    const scope = e.currentTarget.dataset.scope
    if (scope) this.setData({ latestScope: scope })
  },
  onPoemTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) {
      wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
    }
  },
  onArtworkTap(e) {
    const id = e.currentTarget.dataset.id
    if (id) {
      wx.navigateTo({ url: `/pages/artwork-detail/artwork-detail?id=${id}` })
    }
  },
  filterByTheme(e) {
    const theme = e.currentTarget.dataset.theme
    wx.switchTab({
      url: '/pages/square/square',
      success() {
        getApp().globalData.filterTheme = theme
        const pages = getCurrentPages()
        const squarePage = pages[pages.length - 1]
        if (squarePage && squarePage.onFilterFromHome) {
          squarePage.onFilterFromHome(theme)
        }
      },
      fail(err) { console.error('跳转失败:', err) }
    })
  },
  filterArtworkByTheme(e) {
    const theme = e.currentTarget.dataset.theme
    wx.switchTab({
      url: '/pages/artworks/artworks',
      success() {
        getApp().globalData.filterArtworkTheme = theme
        const pages = getCurrentPages()
        const artworksPage = pages[pages.length - 1]
        if (artworksPage && artworksPage.onFilterFromHome) {
          artworksPage.onFilterFromHome(theme)
        }
      },
      fail(err) { console.error('跳转失败:', err) }
    })
  },
  onArtworkColumnTap(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    if (!id) return
    wx.switchTab({
      url: '/pages/artworks/artworks',
      success() {
        getApp().globalData.filterArtworkColumn = { id, name }
        const pages = getCurrentPages()
        const artworksPage = pages[pages.length - 1]
        if (artworksPage && artworksPage.enterColumn) {
          artworksPage.enterColumn({ currentTarget: { dataset: { id, name } } })
        }
      }
    })
  },
  onPoemColumnTap(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    wx.switchTab({
      url: '/pages/square/square',
      success() {
        getApp().globalData.filterPoemColumn = { id, name }
      }
    })
  },
  goArtworks() {
    wx.switchTab({ url: '/pages/artworks/artworks' })
  },
  goSquare() {
    wx.switchTab({ url: '/pages/square/square' })
  }
})
