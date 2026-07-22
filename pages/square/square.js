// pages/square/square.js
const app = getApp()
const { callLocal } = require('../../utils/localData')
let pageNum = 1
const PAGE_SIZE = 10

Page({
  data: {
    poems: [],
    loading: true,
    loadingMore: false,
    hasMore: true,
    keyword: '',
    grade: '',
    theme: '',
    sort: 'latest',
    showFilter: false,
    grades: ['全部', '四年级', '五年级', '六年级'],
    themes: ['全部', '自然', '想象', '生活', '成长', '书与学习', '其他'],
    selectedGrade: '全部',
    selectedTheme: '全部',
    sortOptions: ['最新', '最热'],
    sortIndex: 0
  },
  onLoad(options) {
    pageNum = 1
    const keyword = options.keyword || ''
    const grade = options.grade || ''
    const theme = options.theme || ''
    this.setData({
      keyword: decodeURIComponent(keyword),
      grade: decodeURIComponent(grade),
      theme: decodeURIComponent(theme),
      selectedGrade: decodeURIComponent(grade) || '全部',
      selectedTheme: decodeURIComponent(theme) || '全部'
    })
    this.loadPoems(true)
  },
  onShow() {
    // 从首页传递的筛选条件
    const filterTheme = getApp().globalData.filterTheme
    const filterKeyword = getApp().globalData.filterKeyword
    if (filterTheme) {
      getApp().globalData.filterTheme = ''
      this.setData({ selectedTheme: filterTheme })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
    }
    if (filterKeyword) {
      getApp().globalData.filterKeyword = ''
      this.setData({ keyword: filterKeyword })
      pageNum = 1
      this.setData({ hasMore: true })
      this.loadPoems(true)
    }
  },
  onFilterFromHome(theme) {
    this.setData({ selectedTheme: theme })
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

    const params = {
      action: this.data.sortIndex === 0 ? 'latest' : 'hot',
      page: pageNum,
      limit: PAGE_SIZE,
      keyword: this.data.keyword,
      grade: this.data.selectedGrade === '全部' ? '' : this.data.selectedGrade,
      theme: this.data.selectedTheme === '全部' ? '' : this.data.selectedTheme
    }

    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoems',
      data: params
    }).then(res => {
      if (res.result && res.result.data) {
        const newList = res.result.data
        this.setData({
          poems: refresh ? newList : [...this.data.poems, ...newList],
          loading: false,
          loadingMore: false,
          hasMore: newList.length >= PAGE_SIZE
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
    this.setData({ keyword: e.detail.value })
  },
  onSearch() {
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  toggleFilter() {
    this.setData({ showFilter: !this.data.showFilter })
  },
  selectGrade(e) {
    const grade = e.currentTarget.dataset.value
    this.setData({ selectedGrade: grade, showFilter: false })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  selectTheme(e) {
    const theme = e.currentTarget.dataset.value
    this.setData({ selectedTheme: theme, showFilter: false })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  },
  onSortChange(e) {
    const index = parseInt(e.currentTarget.dataset.index)
    this.setData({ sortIndex: index })
    pageNum = 1
    this.setData({ hasMore: true })
    this.loadPoems(true)
  }
})
