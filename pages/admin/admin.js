// pages/admin/admin.js
const app = getApp()
const THEMES = ['自然', '想象', '生活', '成长', '书与学习', '其他']
const GRADES = ['四年级', '五年级', '六年级']

Page({
  data: {
    activeTab: 0,
    // 诗歌管理
    poems: [],
    loading: true,
    showEditor: false,
    isEditing: false,
    editId: '',
    form: {
      title: '', author: '', grade: '四年级', age: '',
      teacher: '', theme: '自然', content: '', imageUrl: '',
      recommended: false, status: 'published'
    },
    // 评论审核
    pendingComments: [],
    approvedComments: [],
    commentsLoading: true,
    // 分类管理
    categories: [],
    newCategory: '',
    // 数据统计
    stats: {}
  },
  onLoad() {
    this.loadPoems()
    this.loadComments()
    this.loadStats()
  },
  switchTab(e) {
    this.setData({ activeTab: parseInt(e.currentTarget.dataset.index) })
    if (this.data.activeTab === 0) this.loadPoems()
    if (this.data.activeTab === 1) this.loadComments()
    if (this.data.activeTab === 3) this.loadStats()
  },
  // ===== 诗歌管理 =====
  loadPoems() {
    this.setData({ loading: true })
    wx.cloud.callFunction({
      name: 'getPoems',
      data: { action: 'all' }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ poems: res.result.data, loading: false })
      } else {
        this.setData({ loading: false })
      }
    }).catch(() => this.setData({ loading: false }))
  },
  onNewPoem() {
    this.setData({
      showEditor: true,
      isEditing: false,
      editId: '',
      form: { title: '', author: '', grade: '四年级', age: '', teacher: '', theme: '自然', content: '', imageUrl: '', recommended: false, status: 'published' }
    })
  },
  onEditPoem(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    this.setData({
      showEditor: true,
      isEditing: true,
      editId: id,
      form: {
        title: poem.title, author: poem.author, grade: poem.grade,
        age: poem.age.toString(), teacher: poem.teacher || '',
        theme: poem.theme, content: poem.content,
        imageUrl: poem.imageUrl || '',
        recommended: poem.recommended || false,
        status: poem.status || 'published'
      }
    })
  },
  onFormChange(e) {
    const field = e.currentTarget.dataset.field
    const value = e.detail.value
    this.setData({ [`form.${field}`]: value })
  },
  onCategoryInput(e) {
    this.setData({ newCategory: e.detail.value })
  },
  onSwitchChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },
  onImageUpload() {
    wx.chooseImage({
      count: 1,
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        wx.showLoading({ title: '上传中...' })
        const cloudPath = `poems/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${filePath.split('.').pop()}`
        wx.cloud.uploadFile({
          cloudPath,
          filePath,
          success: (uploadRes) => {
            this.setData({ 'form.imageUrl': uploadRes.fileID })
            wx.hideLoading()
            wx.showToast({ title: '上传成功', icon: 'success' })
          },
          fail: () => {
            wx.hideLoading()
            wx.showToast({ title: '上传失败', icon: 'none' })
          }
        })
      }
    })
  },
  onSavePoem() {
    const form = this.data.form
    if (!form.title || !form.author || !form.content) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    const data = {
      ...form,
      age: parseInt(form.age) || 0,
      action: this.data.isEditing ? 'update' : 'create',
      poemId: this.data.editId
    }

    wx.cloud.callFunction({
      name: 'managePoem',
      data
    }).then(res => {
      wx.hideLoading()
      if (res.result && res.result.success) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        this.setData({ showEditor: false })
        this.loadPoems()
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'none' })
    })
  },
  onDeletePoem(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '确认删除',
      content: '删除后不可恢复，确定删除吗？',
      success: (res) => {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' })
          wx.cloud.callFunction({
            name: 'managePoem',
            data: { action: 'delete', poemId: id }
          }).then(res => {
            wx.hideLoading()
            if (res.result && res.result.success) {
              wx.showToast({ title: '删除成功', icon: 'success' })
              this.loadPoems()
            }
          }).catch(() => {
            wx.hideLoading()
            wx.showToast({ title: '删除失败', icon: 'none' })
          })
        }
      }
    })
  },
  toggleRecommend(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.cloud.callFunction({
      name: 'managePoem',
      data: { action: 'toggleRecommend', poemId: id, recommended: !poem.recommended }
    }).then(res => {
      if (res.result && res.result.success) {
        this.loadPoems()
      }
    })
  },
  toggleStatus(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    const newStatus = poem.status === 'published' ? 'draft' : 'published'
    wx.cloud.callFunction({
      name: 'managePoem',
      data: { action: 'toggleStatus', poemId: id, status: newStatus }
    }).then(res => {
      if (res.result && res.result.success) {
        this.loadPoems()
      }
    })
  },
  cancelEdit() {
    this.setData({ showEditor: false })
  },
  // ===== 评论审核 =====
  loadComments() {
    this.setData({ commentsLoading: true })
    wx.cloud.callFunction({
      name: 'manageComment',
      data: { action: 'list' }
    }).then(res => {
      if (res.result) {
        this.setData({
          pendingComments: res.result.pending || [],
          approvedComments: res.result.approved || [],
          commentsLoading: false
        })
      } else {
        this.setData({ commentsLoading: false })
      }
    }).catch(() => this.setData({ commentsLoading: false }))
  },
  onApproveComment(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'manageComment',
      data: { action: 'approve', commentId: id }
    }).then(res => {
      if (res.result && res.result.success) {
        wx.showToast({ title: '已通过', icon: 'success' })
        this.loadComments()
      }
    })
  },
  onRejectComment(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'manageComment',
      data: { action: 'reject', commentId: id }
    }).then(res => {
      if (res.result && res.result.success) {
        wx.showToast({ title: '已拒绝', icon: 'success' })
        this.loadComments()
      }
    })
  },
  // ===== 分类管理 =====
  onAddCategory() {
    const name = this.data.newCategory.trim()
    if (!name) return
    wx.cloud.callFunction({
      name: 'manageCategory',
      data: { action: 'add', name }
    }).then(res => {
      if (res.result && res.result.success) {
        wx.showToast({ title: '添加成功', icon: 'success' })
        this.setData({ newCategory: '' })
        this.loadCategories()
      }
    })
  },
  onDeleteCategory(e) {
    const id = e.currentTarget.dataset.id
    wx.cloud.callFunction({
      name: 'manageCategory',
      data: { action: 'delete', categoryId: id }
    }).then(res => {
      if (res.result && res.result.success) {
        wx.showToast({ title: '已删除', icon: 'success' })
        this.loadCategories()
      }
    })
  },
  loadCategories() {
    wx.cloud.callFunction({
      name: 'manageCategory',
      data: { action: 'list' }
    }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ categories: res.result.data })
      }
    })
  },
  // ===== 数据统计 =====
  loadStats() {
    wx.cloud.callFunction({
      name: 'getStats',
      data: {}
    }).then(res => {
      if (res.result) {
        this.setData({ stats: res.result })
      }
    })
  }
})
