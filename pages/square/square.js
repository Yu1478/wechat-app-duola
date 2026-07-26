// pages/square/square.js
const app = getApp()
const { callLocal } = require('../../utils/localData')
let pageNum = 1
const PAGE_SIZE = 10
let searchTimer = null

Page({
  data: {
    poems: [],
    loading: true,
    loadingMore: false,
    hasMore: true,
    keyword: '',
    likedIds: [],
    theme: '',
    sort: 'latest',
    showFilter: false,
    themes: ['全部', '自然', '想象', '生活', '成长', '书与学习', '其他'],
    selectedTheme: '全部',
    sortOptions: ['最新', '最热'],
    sortIndex: 0,
    seenEngagementResetAt: 0,
    seenEngagementChangedAt: 0
  },
  onLoad(options) {
    pageNum = 1
    const keyword = options.keyword || ''
    const theme = options.theme || ''
    this.setData({
      keyword: decodeURIComponent(keyword),
      theme: decodeURIComponent(theme),
      selectedTheme: decodeURIComponent(theme) || '全部'
    })
    this.loadPoems(true)
  },
  onShow() {
    if (this.syncEngagementReset()) return
    if (this.syncEngagementChange()) return
    const likedIds = getApp().globalData.filterLikedIds
    if (likedIds && likedIds.length) {
      getApp().globalData.filterLikedIds = []
      this.setData({
        likedIds,
        keyword: '',
        selectedTheme: '全部',
        showFilter: false
      })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
      return
    }
    // 从首页传递的主题筛选
    const filterTheme = getApp().globalData.filterTheme
    if (filterTheme) {
      getApp().globalData.filterTheme = ''
      this.setData({ selectedTheme: filterTheme })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
    }
  },
  onFilterFromHome(theme) {
    this.setData({ selectedTheme: theme, likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onSearchFromHome(keyword) {
    this.setData({ keyword: keyword, selectedTheme: '全部', likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onPullDownRefresh() {
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true, () => {
      wx.stopPullDownRefresh()
    })
  },
  onReachBottom() {
    if (!this.data.hasMore || this.data.loadingMore) return
    this.loadPoems(false)
  },
  loadPoems(refresh, callback) {
    if (refresh) {
      this.setData({ loading: true })
    } else {
      this.setData({ loadingMore: true })
    }

    const likedMode = this.data.likedIds && this.data.likedIds.length > 0
    const params = {
      action: likedMode ? 'all' : (this.data.sortIndex === 0 ? 'latest' : 'hot'),
      page: pageNum,
      limit: likedMode ? 200 : PAGE_SIZE,
      keyword: this.data.keyword,
      theme: this.data.selectedTheme === '全部' ? '' : this.data.selectedTheme
    }

    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: params
    }).then(res => {
      if (res.result && res.result.data) {
        const sourceList = res.result.data
        const newList = likedMode
          ? sourceList.filter(item => this.data.likedIds.includes(item._id))
          : sourceList
        const poems = refresh ? newList : this.mergePoems(this.data.poems, newList)
        this.setData({
          poems,
          loading: false,
          loadingMore: false,
          hasMore: likedMode ? false : newList.length >= PAGE_SIZE
        })
        pageNum++
      } else {
        this.setData({
          poems: refresh ? [] : this.data.poems,
          loading: false,
          loadingMore: false,
          hasMore: false
        })
      }
      if (callback) callback()
    }).catch(err => {
      console.error(err)
      this.setData({ loading: false, loadingMore: false })
      if (callback) callback()
    })
  },
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value, likedIds: [] })
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
    }, 450)
  },
  onSearch() {
    if (searchTimer) clearTimeout(searchTimer)
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onClearSearch() {
    this.setData({ keyword: '' })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onClearLikedFilter() {
    this.setData({ likedIds: [], keyword: '', selectedTheme: '全部' })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  syncEngagementReset() {
    const resetAt = app.globalData.engagementResetAt || 0
    if (!resetAt || this.data.seenEngagementResetAt === resetAt) return false
    app.globalData.likedPoems = []
    app.globalData.likedRecordings = []
    wx.setStorageSync('likedPoems', [])
    wx.setStorageSync('likedRecordings', [])
    this.setData({
      likedIds: [],
      seenEngagementResetAt: resetAt,
      hasMore: true
    })
    pageNum = 1
    this.loadPoems(true)
    return true
  },
  syncEngagementChange() {
    const changedAt = app.globalData.engagementChangedAt || 0
    if (!changedAt || this.data.seenEngagementChangedAt === changedAt) return false
    this.setData({
      seenEngagementChangedAt: changedAt,
      hasMore: true
    })
    pageNum = 1
    this.loadPoems(true)
    return true
  },
  mergePoems(currentList, nextList) {
    const seen = {}
    return [...(currentList || []), ...(nextList || [])].filter(item => {
      if (!item || !item._id || seen[item._id]) return false
      seen[item._id] = true
      return true
    })
  },
  resetFilters() {
    if (searchTimer) clearTimeout(searchTimer)
    this.setData({
      likedIds: [],
      keyword: '',
      selectedTheme: '全部',
      showFilter: false,
      sortIndex: 0,
      hasMore: true
    })
    pageNum = 1
    this.loadPoems(true)
  },
  toggleFilter() {
    this.setData({ showFilter: !this.data.showFilter })
  },
  selectTheme(e) {
    const theme = e.currentTarget.dataset.value
    this.setData({ selectedTheme: theme, showFilter: false, likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onSortChange(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    this.setData({ sortIndex: index, likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  }
})
