// pages/square/square.js
const app = getApp()
const { callLocal } = require('../../utils/localData')
let pageNum = 1
const PAGE_SIZE = 10
let searchTimer = null

Page({
  data: {
    columns: [],
    poems: [],
    topPoems: [],
    latestPoems: [],
    themes: ['自然', '想象', '生活', '成长', '书与学习', '其他'],
    loading: true,
    loadingMore: false,
    hasMore: true,
    keyword: '',
    selectedColumnId: '',
    selectedColumnName: '',
    sortIndex: 0,
    likedIds: [],
    seenEngagementResetAt: 0,
    seenEngagementChangedAt: 0
  },
  onLoad(options) {
    const keyword = decodeURIComponent(options.keyword || '')
    const columnId = decodeURIComponent(options.columnId || '')
    const columnName = decodeURIComponent(options.columnName || '')
    this.setData({ keyword, selectedColumnId: columnId, selectedColumnName: columnName })
    if (keyword || columnId) {
      this.loadPoems(true)
    } else {
      this.loadColumns()
      this.loadDashboard()
    }
  },
  onShow() {
    if (this.syncEngagementReset()) return
    if (this.syncEngagementChange()) return
    // 从首页传递的点赞ID筛选
    const likedIds = getApp().globalData.filterLikedIds
    if (likedIds && likedIds.length) {
      getApp().globalData.filterLikedIds = []
      this.setData({ likedIds, keyword: '', selectedColumnId: '', selectedColumnName: '' })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
      return
    }
    // 从首页传递的专栏筛选
    const filterColumn = getApp().globalData.filterPoemColumn
    if (filterColumn && filterColumn.id) {
      getApp().globalData.filterPoemColumn = null
      this.setData({ selectedColumnId: filterColumn.id, selectedColumnName: filterColumn.name || '', keyword: '' })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
      return
    }
    // 从首页传递的主题筛选（兼容旧版）
    const filterTheme = getApp().globalData.filterTheme
    if (filterTheme) {
      getApp().globalData.filterTheme = ''
      this.setData({ keyword: filterTheme, selectedColumnId: '', selectedColumnName: '' })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
      return
    }
    // 没有筛选条件时，如果专栏为空则重新加载
    if (!this.data.selectedColumnId && this.data.columns.length === 0 && !this.data.loading) {
      this.loadColumns()
    }
  },
  showAllPoems() {
    this.setData({ selectedColumnId: '__all__', selectedColumnName: '全部诗歌', keyword: '', hasMore: true, likedIds: [] })
    pageNum = 1
    this.loadPoems(true)
  },
  onSearchFromHome(keyword) {
    this.setData({ keyword, selectedColumnId: '', selectedColumnName: '' })
    this.loadPoems(true)
  },
  onFilterFromHome(theme) {
    this.setData({ keyword: theme, selectedColumnId: '', selectedColumnName: '', likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onPullDownRefresh() {
    if (this.data.keyword || this.data.selectedColumnId) {
      this.loadPoems(true, () => wx.stopPullDownRefresh())
      return
    }
    this.loadColumns(() => wx.stopPullDownRefresh())
  },
  onReachBottom() {
    if (!this.data.selectedColumnId && !this.data.keyword) return
    if (!this.data.hasMore || this.data.loadingMore) return
    this.loadPoems(false)
  },
  loadColumns(callback) {
    this.setData({ loading: true, poems: [], selectedColumnId: '', selectedColumnName: '', hasMore: false })
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({ name: 'getPoems', data: { action: 'columns' } }).then(res => {
      this.setData({
        columns: res.result && res.result.data ? res.result.data : [],
        loading: false
      })
      if (callback) callback()
    }).catch(err => {
      console.error(err)
      this.setData({ loading: false })
      if (callback) callback()
    })
  },
  loadDashboard() {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    Promise.all([
      call({ name: 'getPoems', data: { action: 'hot', limit: 3 } }),
      call({ name: 'getPoems', data: { action: 'latest', limit: 5 } })
    ]).then(([hotRes, latestRes]) => {
      this.setData({
        topPoems: ((hotRes.result && hotRes.result.data) || []).filter(item => Number(item.likes || 0) > 0),
        latestPoems: (latestRes.result && latestRes.result.data) || []
      })
    }).catch(() => {})
  },
  openDashboardPoem(e) {
    const id = e.currentTarget.dataset.id
    if (id) wx.navigateTo({ url: `/pages/detail/detail?id=${id}` })
  },
  filterDashboardTheme(e) {
    this.onFilterFromHome(e.currentTarget.dataset.theme)
  },
  loadPoems(refresh, callback) {
    if (refresh) pageNum = 1
    this.setData(refresh ? { loading: true } : { loadingMore: true })
    const likedMode = this.data.likedIds && this.data.likedIds.length > 0
    const params = {
      action: likedMode ? 'latest' : (this.data.sortIndex === 0 ? 'latest' : 'hot'),
      page: pageNum,
      limit: likedMode ? 200 : PAGE_SIZE,
      keyword: this.data.keyword
    }
    // 传 columnId，但 "__all__" 表示全部诗歌不筛选
    if (this.data.selectedColumnId && this.data.selectedColumnId !== '__all__') {
      params.columnId = this.data.selectedColumnId
    }
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({ name: 'getPoems', data: params }).then(res => {
      const sourceList = res.result && res.result.data ? res.result.data : []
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
      if (callback) callback()
    }).catch(err => {
      console.error(err)
      this.setData({ loading: false, loadingMore: false })
      if (callback) callback()
    })
  },
  mergePoems(currentList, nextList) {
    const seen = {}
    return [...(currentList || []), ...(nextList || [])].filter(item => {
      if (!item || !item._id || seen[item._id]) return false
      seen[item._id] = true
      return true
    })
  },
  enterColumn(e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    this.setData({ selectedColumnId: id, selectedColumnName: name, keyword: '', hasMore: true, likedIds: [] })
    pageNum = 1
    this.loadPoems(true)
  },
  backToColumns() {
    if (searchTimer) clearTimeout(searchTimer)
    this.setData({ keyword: '', selectedColumnId: '', selectedColumnName: '', sortIndex: 0, likedIds: [] })
    pageNum = 1
    this.loadColumns()
  },
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value, selectedColumnId: '', selectedColumnName: '', likedIds: [] })
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
    }, 450)
  },
  onSearch() {
    if (searchTimer) clearTimeout(searchTimer)
    if (!this.data.keyword.trim()) {
      this.backToColumns()
      return
    }
    this.setData({ selectedColumnId: '', selectedColumnName: '', likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onClearSearch() {
    this.backToColumns()
  },
  onClearLikedFilter() {
    this.setData({ likedIds: [], keyword: '', selectedColumnId: '', selectedColumnName: '' })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadColumns()
  },
  onSortChange(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10)
    this.setData({ sortIndex: index, likedIds: [] })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  resetFilters() {
    this.backToColumns()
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
    this.loadColumns()
    return true
  },
  syncEngagementChange() {
    const changedAt = app.globalData.engagementChangedAt || 0
    if (!changedAt || this.data.seenEngagementChangedAt === changedAt) return false
    this.setData({ seenEngagementChangedAt: changedAt, hasMore: true })
    pageNum = 1
    this.loadPoems(true)
    return true
  }
})
