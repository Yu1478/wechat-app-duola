// pages/admin/admin.js
const app = getApp()
const THEMES = ['自然', '想象', '生活', '成长', '书与学习', '其他']
const GRADES = ['四年级', '五年级', '六年级']

Page({
  data: {
    activeTab: 0,
    adminRole: 'admin',
    adminName: '管理员',
    // 诗歌管理
    poems: [],
    loading: true,
    showEditor: false,
    isEditing: false,
    editId: '',
    form: { title: '', author: '', grade: '四年级', age: '', teacher: '', theme: '自然', content: '', imageUrl: '', recommended: false, status: 'published' },
    // 评论审核
    pendingComments: [],
    approvedComments: [],
    commentsLoading: true,
    // 分类管理
    categories: [],
    newCategory: '',
    // 数据统计
    stats: {},
    // 管理员管理
    admins: [],
    showAdminEditor: false,
    adminForm: { name: '', password: '', role: 'admin' },
    editingAdminId: ''
  },
  onLoad() {
    const role = wx.getStorageSync('adminRole') || 'admin'
    const name = wx.getStorageSync('adminName') || '管理员'
    this.setData({ adminRole: role, adminName: name })
    this.loadPoems()
    this.loadComments()
    this.loadStats()
  },
  switchTab(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    this.setData({ activeTab: idx })
    if (idx === 0) this.loadPoems()
    if (idx === 1) this.loadComments()
    if (idx === 2) this.loadStats()
    if (idx === 3 && this.data.adminRole === 'super_admin') this.loadAdmins()
  },

  // ===== 诗歌管理 =====
  loadPoems() {
    this.setData({ loading: true })
    wx.cloud.callFunction({ name: 'getPoems', data: { action: 'all' } }).then(res => {
      if (res.result && res.result.data) {
        this.setData({ poems: res.result.data, loading: false })
      } else {
        this.setData({ loading: false })
      }
    }).catch(() => this.setData({ loading: false }))
  },
  onNewPoem() {
    this.setData({
      showEditor: true, isEditing: false, editId: '',
      form: { title: '', author: '', grade: '四年级', age: '', teacher: '', theme: '自然', content: '', imageUrl: '', recommended: false, status: 'published' }
    })
  },
  onEditPoem(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    this.setData({
      showEditor: true, isEditing: true, editId: id,
      form: { title: poem.title, author: poem.author, grade: poem.grade, age: poem.age ? poem.age.toString() : '', teacher: poem.teacher || '', theme: poem.theme, content: poem.content, imageUrl: poem.imageUrl || '', recommended: poem.recommended || false, status: poem.status || 'published' }
    })
  },
  onFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },
  onSwitchChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },
  onImageUpload() {
    // 必须先填写标题和作者
    if (!this.data.form.title || !this.data.form.author) {
      wx.showToast({ title: '请先填写标题和作者', icon: 'none' })
      return
    }
    wx.chooseImage({
      count: 1,
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        wx.showLoading({ title: '上传中...' })
        const cloudPath = `poems/${this.data.form.author}_${this.data.form.title}_${Date.now()}.${filePath.split('.').pop()}`
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          this.setData({ 'form.imageUrl': uploadRes.fileID })
          wx.hideLoading()
          wx.showToast({ title: '上传成功', icon: 'success' })
        }).catch(() => {
          wx.hideLoading()
          wx.showToast({ title: '上传失败', icon: 'none' })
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
    const data = { ...form, age: parseInt(form.age) || 0, action: this.data.isEditing ? 'update' : 'create', poemId: this.data.editId }
    wx.cloud.callFunction({ name: 'managePoem', data }).then(res => {
      wx.hideLoading()
      if (res.result && res.result.success) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        this.setData({ showEditor: false })
        this.loadPoems()
      } else {
        wx.showToast({ title: '保存失败', icon: 'none' })
      }
    }).catch(() => { wx.hideLoading(); wx.showToast({ title: '保存失败', icon: 'none' }) })
  },
  onDeletePoem(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '确认删除', content: '删除后不可恢复，确定删除吗？', success: (res) => {
      if (res.confirm) {
        wx.showLoading({ title: '删除中...' })
        wx.cloud.callFunction({ name: 'managePoem', data: { action: 'delete', poemId: id } }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) { wx.showToast({ title: '删除成功', icon: 'success' }); this.loadPoems() }
        }).catch(() => { wx.hideLoading(); wx.showToast({ title: '删除失败', icon: 'none' }) })
      }
    }})
  },
  toggleRecommend(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.cloud.callFunction({ name: 'managePoem', data: { action: 'toggleRecommend', poemId: id, recommended: !poem.recommended } }).then(r => {
      if (r.result && r.result.success) this.loadPoems()
    })
  },
  toggleStatus(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.cloud.callFunction({ name: 'managePoem', data: { action: 'toggleStatus', poemId: id, status: poem.status === 'published' ? 'draft' : 'published' } }).then(r => {
      if (r.result && r.result.success) this.loadPoems()
    })
  },
  cancelEdit() { this.setData({ showEditor: false }) },

  // ===== 评论审核 =====
  loadComments() {
    this.setData({ commentsLoading: true })
    wx.cloud.callFunction({ name: 'manageComment', data: { action: 'list' } }).then(res => {
      if (res.result) {
        this.setData({ pendingComments: res.result.pending || [], approvedComments: res.result.approved || [], commentsLoading: false })
      } else {
        this.setData({ commentsLoading: false })
      }
    }).catch(() => this.setData({ commentsLoading: false }))
  },
  onApproveComment(e) {
    wx.cloud.callFunction({ name: 'manageComment', data: { action: 'approve', commentId: e.currentTarget.dataset.id } }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '已通过', icon: 'success' }); this.loadComments() }
    })
  },
  onRejectComment(e) {
    wx.cloud.callFunction({ name: 'manageComment', data: { action: 'reject', commentId: e.currentTarget.dataset.id } }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '已拒绝', icon: 'success' }); this.loadComments() }
    })
  },

  // ===== 分类管理 =====
  onAddCategory() {
    const name = this.data.newCategory.trim()
    if (!name) return
    wx.cloud.callFunction({ name: 'manageCategory', data: { action: 'add', name } }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '添加成功', icon: 'success' }); this.setData({ newCategory: '' }); this.loadCategories() }
    })
  },
  onDeleteCategory(e) {
    wx.cloud.callFunction({ name: 'manageCategory', data: { action: 'delete', categoryId: e.currentTarget.dataset.id } }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '已删除', icon: 'success' }); this.loadCategories() }
    })
  },
  loadCategories() {
    wx.cloud.callFunction({ name: 'manageCategory', data: { action: 'list' } }).then(r => {
      if (r.result && r.result.data) this.setData({ categories: r.result.data })
    })
  },

  // ===== 数据统计 =====
  loadStats() {
    wx.cloud.callFunction({ name: 'getStats', data: {} }).then(r => {
      if (r.result) this.setData({ stats: r.result })
    })
  },

  // ===== 管理员管理（仅超管） =====
  loadAdmins() {
    wx.cloud.callFunction({ name: 'manageAdmin', data: { action: 'list' } }).then(r => {
      if (r.result && r.result.data) this.setData({ admins: r.result.data })
    })
  },
  onNewAdmin() {
    this.setData({ showAdminEditor: true, editingAdminId: '', adminForm: { name: '', password: '', role: 'admin' } })
  },
  onEditAdmin(e) {
    const id = e.currentTarget.dataset.id
    const admin = this.data.admins.find(a => a._id === id)
    if (!admin) return
    this.setData({ showAdminEditor: true, editingAdminId: id, adminForm: { name: admin.name, password: '', role: admin.role } })
  },
  onAdminFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`adminForm.${field}`]: e.detail.value })
  },
  onAdminRoleChange(e) {
    this.setData({ 'adminForm.role': e.detail.value === 0 ? 'super_admin' : 'admin' })
  },
  onSaveAdmin() {
    const form = this.data.adminForm
    if (!form.name) { wx.showToast({ title: '请输入名称', icon: 'none' }); return }
    if (!this.data.editingAdminId && !form.password) { wx.showToast({ title: '请输入密码', icon: 'none' }); return }
    const data = { action: this.data.editingAdminId ? 'update' : 'add', adminId: this.data.editingAdminId, name: form.name, role: form.role }
    if (form.password) data.password = form.password
    wx.cloud.callFunction({ name: 'manageAdmin', data }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        this.setData({ showAdminEditor: false })
        this.loadAdmins()
      } else {
        wx.showToast({ title: r.result ? r.result.message : '失败', icon: 'none' })
      }
    })
  },
  onDeleteAdmin(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '确认删除', content: '确定删除该管理员吗？', success: (res) => {
      if (res.confirm) {
        wx.cloud.callFunction({ name: 'manageAdmin', data: { action: 'delete', adminId: id } }).then(r => {
          if (r.result && r.result.success) { wx.showToast({ title: '已删除', icon: 'success' }); this.loadAdmins() }
          else { wx.showToast({ title: r.result ? r.result.message : '失败', icon: 'none' }) }
        })
      }
    }})
  },
  cancelAdminEdit() { this.setData({ showAdminEditor: false }) },

  // ===== 退出登录 =====
  onLogout() {
    wx.removeStorageSync('adminRole')
    wx.removeStorageSync('adminName')
    wx.navigateBack()
  }
})
