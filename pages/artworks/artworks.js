const { callLocal } = require('../../utils/localData')
let pageNum = 1
const PAGE_SIZE = 10
let searchTimer = null

Page({
  data: {
    columns: [],
    artworks: [],
    topArtworks: [],
    latestArtworks: [],
    themes: ['自然', '家乡', '校园', '人物', '想象', '节日', '其他'],
    loading: true,
    loadingMore: false,
    hasMore: true,
    keyword: '',
    selectedColumnId: '',
    selectedColumnName: '',
    sortIndex: 0
  },
  onLoad(options) {
    const keyword = decodeURIComponent(options.keyword || '')
    const columnId = decodeURIComponent(options.columnId || '')
    const columnName = decodeURIComponent(options.columnName || '')
    this.setData({ keyword, selectedColumnId: columnId, selectedColumnName: columnName })
    if (keyword || columnId) {
      this.loadArtworks(true)
    } else {
      this.loadColumns()
      this.loadDashboard()
    }
  },
  onShow() {
    const filterColumn = getApp().globalData.filterArtworkColumn
    if (filterColumn && filterColumn.id) {
      getApp().globalData.filterArtworkColumn = null
      this.setData({ selectedColumnId: filterColumn.id, selectedColumnName: filterColumn.name || '', keyword: '' })
      this.loadArtworks(true)
      return
    }
    const filterTheme = getApp().globalData.filterArtworkTheme
    if (filterTheme) {
      getApp().globalData.filterArtworkTheme = ''
      this.setData({ keyword: filterTheme, selectedColumnId: '', selectedColumnName: '' })
      this.loadArtworks(true)
    }
  },
  onSearchFromHome(keyword) {
    this.setData({ keyword, selectedColumnId: '', selectedColumnName: '' })
    this.loadArtworks(true)
  },
  onFilterFromHome(theme) {
    this.setData({ keyword: theme, selectedColumnId: '', selectedColumnName: '' })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadArtworks(true)
  },
  onPullDownRefresh() {
    if (this.data.keyword || this.data.selectedColumnId) {
      this.loadArtworks(true, () => wx.stopPullDownRefresh())
      return
    }
    this.loadColumns(() => wx.stopPullDownRefresh())
  },
  onReachBottom() {
    if (!this.data.selectedColumnId && !this.data.keyword) return
    if (!this.data.hasMore || this.data.loadingMore) return
    this.loadArtworks(false)
  },
  loadColumns(callback) {
    this.setData({ loading: true, artworks: [], selectedColumnId: '', selectedColumnName: '', hasMore: false })
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({ name: 'getArtworks', data: { action: 'columns' } }).then(res => {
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
      call({ name: 'getArtworks', data: { action: 'hot', limit: 3 } }),
      call({ name: 'getArtworks', data: { action: 'latest', limit: 5 } })
    ]).then(([hotRes, latestRes]) => {
      this.setData({
        topArtworks: ((hotRes.result && hotRes.result.data) || []).filter(item => Number(item.likes || 0) > 0),
        latestArtworks: (latestRes.result && latestRes.result.data) || []
      })
    }).catch(() => {})
  },
  openDashboardArtwork(e) {
    const id = e.currentTarget.dataset.id
    if (id) wx.navigateTo({ url: `/pages/artwork-detail/artwork-detail?id=${id}` })
  },
  filterDashboardTheme(e) {
    this.onFilterFromHome(e.currentTarget.dataset.theme)
  },
  loadArtworks(refresh, callback) {
    if (refresh) pageNum = 1
    this.setData(refresh ? { loading: true } : { loadingMore: true })
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getArtworks',
      data: {
        action: this.data.sortIndex === 0 ? 'latest' : 'hot',
        page: pageNum,
        limit: PAGE_SIZE,
        keyword: this.data.keyword,
        columnId: this.data.selectedColumnId
      }
    }).then(res => {
      const nextList = res.result && res.result.data ? res.result.data : []
      const artworks = refresh ? nextList : this.mergeArtworks(this.data.artworks, nextList)
      this.setData({
        artworks,
        loading: false,
        loadingMore: false,
        hasMore: nextList.length >= PAGE_SIZE
      })
      pageNum++
      if (callback) callback()
    }).catch(err => {
      console.error(err)
      this.setData({ loading: false, loadingMore: false })
      if (callback) callback()
    })
  },
  mergeArtworks(currentList, nextList) {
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
    this.setData({ selectedColumnId: id, selectedColumnName: name, keyword: '', hasMore: true })
    this.loadArtworks(true)
  },
  backToColumns() {
    if (searchTimer) clearTimeout(searchTimer)
    this.setData({ keyword: '', selectedColumnId: '', selectedColumnName: '', sortIndex: 0 })
    this.loadColumns()
  },
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value, selectedColumnId: '', selectedColumnName: '' })
    if (searchTimer) clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      this.loadArtworks(true)
    }, 450)
  },
  onSearch() {
    if (searchTimer) clearTimeout(searchTimer)
    if (!this.data.keyword.trim()) {
      this.backToColumns()
      return
    }
    this.setData({ selectedColumnId: '', selectedColumnName: '' })
    this.loadArtworks(true)
  },
  onClearSearch() {
    this.backToColumns()
  },
  onSortChange(e) {
    const index = parseInt(e.currentTarget.dataset.index, 10)
    this.setData({ sortIndex: index })
    this.loadArtworks(true)
  },
  resetFilters() {
    this.backToColumns()
  }
})
