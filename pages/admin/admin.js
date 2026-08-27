// pages/admin/admin.js
const app = getApp()
const THEMES = ['自然', '想象', '生活', '成长', '书与学习', '其他']
const GRADES = ['四年级', '五年级', '六年级']
const PERMISSION_OPTIONS = [
  { key: 'poemCreate', label: '新增诗歌' },
  { key: 'poemEdit', label: '修改和上下架诗歌' },
  { key: 'poemDelete', label: '删除诗歌' },
  { key: 'artworkCreate', label: '新增和批量导入绘画' },
  { key: 'artworkEdit', label: '修改和上下架绘画' },
  { key: 'artworkDelete', label: '删除绘画' },
  { key: 'columnManage', label: '管理绘画专栏' },
  { key: 'imageReview', label: '审核诗歌背景图片' },
  { key: 'statsReset', label: '清空测试统计' },
  { key: 'manageAdmins', label: '管理普通管理员', superOnly: true }
]

function permissionPreset(preset) {
  const permissions = PERMISSION_OPTIONS.reduce((result, item) => {
    result[item.key] = false
    return result
  }, {})
  if (preset === 'contributor') {
    permissions.poemCreate = true
    permissions.artworkCreate = true
  }
  if (preset === 'content_manager') {
    PERMISSION_OPTIONS.forEach(item => {
      if (!item.superOnly) permissions[item.key] = true
    })
  }
  return permissions
}

Page({
  data: {
    activeTab: 0,
    adminRole: 'admin',
    adminName: '管理员',
    adminUsername: '',
    adminId: '',
    adminPermissions: permissionPreset('custom'),
    canManageAdmins: false,
    requestablePermissions: [],
    sessionLoading: true,
    // 折叠面板状态：true=折叠隐藏，false=展开显示
    foldedSections: {
      poemColumnCreate: true,
      poemColumnList: true,
      poemList: false,
      imagePending: false,
      imagePublished: true,
      columnCreate: true,
      artworkCreate: true,
      artworkColumnList: true,
      artworkList: false,
      statsCleanup: true,
      permissionRequests: true,
      letterReview: false,
      adminList: false
    },
    // 诗歌管理
    poems: [],
    filteredPoems: [],
    bgPoems: [],
    poemColumns: [],
    poemColumnForm: { name: '', imageFileID: '' },
    poemColumnUploading: false,
    poemColumnSaving: false,
    showPoemColumnEditor: false,
    editingPoemColumnId: '',
    poemColumnEditForm: { name: '', imageFileID: '' },
    poemColumnEditUploading: false,
    poemColumnEditSaving: false,
    selectedPoemColumnName: '',
    // 专栏详情模式
    columnDetailMode: false,
    columnDetail: null,
    columnPoems: [],
    columnPoemsLoading: false,
    addablePoems: [],
    searchAddableKeyword: '',
    poemSearchKeyword: '',
    poemBgFilter: 'all',
    poemFilterTabs: [
      { key: 'all', label: '全部' },
      { key: 'hasBg', label: '有背景' },
      { key: 'noBg', label: '无背景' },
      { key: 'recommended', label: '推荐' },
      { key: 'draft', label: '草稿' }
    ],
    loading: true,
    showEditor: false,
    isEditing: false,
    editId: '',
    openMorePoemId: '',
    form: { title: '', author: '', grade: '四年级', age: '', teacher: '', theme: '自然', content: '', imageUrl: '', recommended: false, status: 'published' },
    pendingImages: [],
    pendingLetters: [],
    lettersLoading: false,
    letterReviewingId: '',
    publishingImageId: '',
    lastPublishedBg: null,
    imagesLoading: true,
    // 绘画管理
    artworks: [],
    filteredArtworks: [],
    artworkSearchKeyword: '',
    artworkLoading: false,
    artworkUploading: false,
    artworkSaving: false,
    artworkColumns: [],
    columnUploading: false,
    columnSaving: false,
    columnForm: { name: '', imageFileID: '' },
    selectedArtworkColumnName: '',
    artworkForm: { columnId: '', imageFileID: '', title: '', author: '', keywords: '' },
    artworkEditingId: '',
    artworkScrollIntoView: '',
    artworkBatchMode: false,
    artworkBatchSaving: false,
    artworkBatchItems: [],
    batchArtworkForm: { columnId: '', author: '', keywords: '' },
    selectedBatchColumnName: '',
    // 绘画专栏详情模式
    artworkColumnDetailMode: false,
    artworkColumnDetail: null,
    artworkColumnArtworks: [],
    artworkColumnArtworksLoading: false,
    artworkAddableArtworks: [],
    artworkSearchAddableKeyword: '',
    showArtworkColumnEditor: false,
    editingArtworkColumnId: '',
    artworkColumnEditForm: { name: '', imageFileID: '' },
    artworkColumnEditUploading: false,
    artworkColumnEditSaving: false,
    // 分类管理
    categories: [],
    newCategory: '',
    // 数据统计
    stats: {},
    // 管理员管理
    admins: [],
    permissionRequests: [],
    permissionOptions: PERMISSION_OPTIONS,
    adminPermissionOptions: PERMISSION_OPTIONS.map(item => ({ ...item, checked: false })),
    adminPresetOptions: ['仅录入', '内容管理员', '自定义权限'],
    showAdminEditor: false,
    adminForm: { username: '', name: '', password: '', preset: 'contributor', permissions: permissionPreset('contributor') },
    editingAdminId: '',
    editingAdminRole: ''
  },
  onLoad() {
    const adminToken = wx.getStorageSync('adminToken')
    if (!adminToken) {
      wx.redirectTo({ url: '/pages/admin/login' })
      return
    }
    wx.cloud.callFunction({
      name: 'adminVerify',
      data: { action: 'session', adminToken }
    }).then(res => {
      const result = res.result || {}
      if (!result.success) {
        this.clearAdminSession()
        wx.redirectTo({ url: '/pages/admin/login' })
        return
      }
      this.applyAdminSession(result)
      this.loadPoems()
      this.loadPoemColumns()
      this.loadStats()
    }).catch(() => {
      this.clearAdminSession()
      wx.redirectTo({ url: '/pages/admin/login' })
    })
  },
  applyAdminSession(session) {
    const permissions = { ...permissionPreset('custom'), ...(session.permissions || {}) }
    if (session.role === 'super_admin') {
      PERMISSION_OPTIONS.forEach(item => { permissions[item.key] = true })
    }
    const requestablePermissions = session.role === 'super_admin'
      ? []
      : PERMISSION_OPTIONS.filter(item => !permissions[item.key])
    const data = {
      adminId: session.adminId || '',
      adminUsername: session.username || '',
      adminRole: session.role || 'admin',
      adminName: session.name || '管理员',
      adminPermissions: permissions,
      canManageAdmins: session.role === 'super_admin' || !!permissions.manageAdmins,
      requestablePermissions,
      sessionLoading: false
    }
    this.setData(data)
    wx.setStorageSync('adminId', data.adminId)
    wx.setStorageSync('adminUsername', data.adminUsername)
    wx.setStorageSync('adminRole', data.adminRole)
    wx.setStorageSync('adminName', data.adminName)
    wx.setStorageSync('adminPermissions', permissions)
  },
  adminData(data) {
    return { ...(data || {}), adminToken: wx.getStorageSync('adminToken') }
  },
  callAdmin(name, data) {
    return wx.cloud.callFunction({ name, data: this.adminData(data) })
  },
  clearAdminSession() {
    ;['adminToken', 'adminId', 'adminUsername', 'adminRole', 'adminName', 'adminPermissions']
      .forEach(key => wx.removeStorageSync(key))
  },
  switchTab(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    this.setData({ activeTab: idx })
    if (idx === 0) {
      this.loadPoems()
      this.loadPoemColumns()
    }
    if (idx === 1) {
      this.loadPendingImages()
      this.loadPoems()
    }
    if (idx === 2) this.loadArtworks()
    if (idx === 3) this.loadStats()
    if (idx === 4 && this.data.canManageAdmins) {
      this.loadAdmins()
      if (this.data.adminRole === 'super_admin') this.loadPermissionRequests()
    }
    if (idx === 5) this.loadPendingLetters()
  },

  toggleFold(e) {
    const key = e.currentTarget.dataset.foldKey
    if (key) this.setData({ [`foldedSections.${key}`]: !this.data.foldedSections[key] })
  },

  // ===== 专栏详情模式 =====
  enterColumnDetail(e) {
    const columnId = e.currentTarget.dataset.id || e.currentTarget.dataset.columnId
    const column = this.data.poemColumns.find(item => item._id === columnId)
    if (!column) return
    this.setData({ columnDetailMode: true, columnDetail: column, columnPoems: [], columnPoemsLoading: true })
    this.callAdmin('managePoem', { action: 'listPoemsByColumn', columnId }).then(res => {
      if (res.result && res.result.success) {
        this.setData({ columnPoems: res.result.data || [], columnPoemsLoading: false })
      } else {
        this.setData({ columnPoemsLoading: false })
      }
    }).catch(() => this.setData({ columnPoemsLoading: false }))
  },
  exitColumnDetail() {
    this.setData({
      columnDetailMode: false, columnDetail: null, columnPoems: [],
      addablePoems: [], searchAddableKeyword: ''
    })
  },
  // 从专栏中移出诗歌（移到"待分类"）
  onRemovePoemFromColumn(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const poemId = e.currentTarget.dataset.id
    const columnId = this.data.columnDetail._id
    const poem = this.data.columnPoems.find(p => p._id === poemId)
    wx.showModal({
      title: '移出专栏',
      content: `确定将《${poem ? poem.title : ''}》移出"${this.data.columnDetail.name}"吗？`,
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('managePoem', { action: 'removePoemsFromColumn', columnId, poemIds: [poemId] }).then(r => {
          if (r.result && r.result.success) {
            wx.showToast({ title: '已移出', icon: 'success' })
            this.enterColumnDetail({ currentTarget: { dataset: { id: columnId } } })
            this.loadPoemColumns()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '操作失败'), icon: 'none' })
          }
        })
      }
    })
  },
  // 在专栏中删除诗歌
  onDeletePoemFromColumn(e) {
    if (!this.data.adminPermissions.poemDelete) return this.showPermissionDenied('poemDelete')
    const poemId = e.currentTarget.dataset.id
    const poem = this.data.columnPoems.find(p => p._id === poemId)
    wx.showModal({
      title: '确认删除',
      content: `确定删除《${poem ? poem.title : ''}》吗？删除后不可恢复。`,
      confirmText: '删除',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '删除中...' })
        this.callAdmin('managePoem', { action: 'delete', poemId }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.enterColumnDetail({ currentTarget: { dataset: { id: this.data.columnDetail._id } } })
            this.loadPoemColumns()
            this.loadPoems()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '删除失败'), icon: 'none' })
          }
        }).catch((err) => {
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '删除失败'), icon: 'none' })
        })
      }
    })
  },
  // 搜索可添加的诗歌（不在当前专栏的）
  onSearchAddablePoems(e) {
    const keyword = String(e.detail.value || '').trim().toLowerCase()
    this.setData({ searchAddableKeyword: keyword })
    if (!keyword) { this.setData({ addablePoems: [] }); return }
    // 从全部诗歌中查找不在当前专栏的
    const columnId = this.data.columnDetail._id
    const allPoems = this.data.poems || []
    const matched = allPoems.filter(p => {
      if (p.columnId === columnId) return false
      const kw = keyword
      return [p.title, p.author, p.theme, p.teacher].some(v => String(v || '').toLowerCase().includes(kw))
    }).slice(0, 30)
    this.setData({ addablePoems: matched })
  },
  onClearSearchAddable() {
    this.setData({ searchAddableKeyword: '', addablePoems: [] })
  },
  onAddPoemToColumn(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const poemId = e.currentTarget.dataset.id
    const columnId = this.data.columnDetail._id
    this.callAdmin('managePoem', { action: 'addPoemsToColumn', columnId, poemIds: [poemId] }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: '已添加到专栏', icon: 'success' })
        this.enterColumnDetail({ currentTarget: { dataset: { id: columnId } } })
        this.loadPoemColumns()
      } else {
        wx.showToast({ title: this.friendlyError(r.result, '添加失败'), icon: 'none' })
      }
    })
  },

  // ===== 诗歌管理 =====
  loadPoems() {
    this.setData({ loading: true })
    wx.cloud.callFunction({ name: 'getPoems', data: { action: 'all' } }).then(res => {
      if (res.result && res.result.data) {
        const poems = res.result.data
        this.setData({
          poems,
          bgPoems: poems.filter(item => item.bgImageFileID || item.imageUrl),
          loading: false
        })
        this.syncPoemFilters(poems)
      } else {
        this.setData({ loading: false })
      }
    }).catch((err) => {
      console.error('加载诗歌失败:', err)
      wx.showToast({ title: this.friendlyError(err, '加载诗歌失败'), icon: 'none' })
      this.setData({ loading: false })
    })
  },
  syncPoemFilters(poemsArg) {
    const poems = poemsArg || this.data.poems || []
    const keyword = String(this.data.poemSearchKeyword || '').trim().toLowerCase()
    const filter = this.data.poemBgFilter || 'all'
    const filteredPoems = poems.filter(item => {
      const hasBg = !!(item.bgImageFileID || item.imageUrl)
      const matchesKeyword = !keyword || [item.title, item.author, item.theme, item.teacher]
        .some(value => String(value || '').toLowerCase().includes(keyword))
      const matchesFilter =
        filter === 'all' ||
        (filter === 'hasBg' && hasBg) ||
        (filter === 'noBg' && !hasBg) ||
        (filter === 'recommended' && item.recommended) ||
        (filter === 'draft' && item.status === 'draft')
      return matchesKeyword && matchesFilter
    })
    this.setData({ filteredPoems })
  },
  onPoemSearchInput(e) {
    this.setData({ poemSearchKeyword: e.detail.value || '' })
    this.syncPoemFilters()
  },
  onPoemBgFilterTap(e) {
    this.setData({ poemBgFilter: e.currentTarget.dataset.key || 'all' })
    this.syncPoemFilters()
  },
  togglePoemMore(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ openMorePoemId: this.data.openMorePoemId === id ? '' : id })
  },
  onNewPoem() {
    if (!this.data.adminPermissions.poemCreate) return this.showPermissionDenied('poemCreate')
    this.setData({
      showEditor: true, isEditing: false, editId: '',
      selectedPoemColumnName: '',
      form: { title: '', author: '', grade: '四年级', age: '', teacher: '', theme: '自然', content: '', imageUrl: '', columnId: '', recommended: false, status: 'published' }
    })
  },
  onEditPoem(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    const poemColumn = this.data.poemColumns.find(c => c._id === poem.columnId)
    this.setData({
      showEditor: true, isEditing: true, editId: id,
      selectedPoemColumnName: (poemColumn && poemColumn.name) || poem.columnName || '',
      form: { title: poem.title, author: poem.author, grade: poem.grade, age: poem.age ? poem.age.toString() : '', teacher: poem.teacher || '', theme: poem.theme, content: poem.content, imageUrl: poem.imageUrl || '', columnId: poem.columnId || '', recommended: poem.recommended || false, status: poem.status || 'published' }
    })
  },
  onFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },
  onPickerChange(e) {
    const field = e.currentTarget.dataset.field
    const index = Number(e.detail.value) || 0
    if (field === 'grade') {
      this.setData({ 'form.grade': GRADES[index] || GRADES[0] })
      return
    }
    if (field === 'theme') {
      this.setData({ 'form.theme': THEMES[index] || THEMES[0] })
    }
  },
  onSwitchChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },
  onImageUpload() {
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
        }).catch((err) => {
          console.error('管理员上传背景失败:', err)
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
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
    const requiredPermission = this.data.isEditing ? 'poemEdit' : 'poemCreate'
    if (!this.data.adminPermissions[requiredPermission]) return this.showPermissionDenied(requiredPermission)
    wx.showLoading({ title: '保存中...' })
    const data = { ...form, age: parseInt(form.age) || 0, action: this.data.isEditing ? 'update' : 'create', poemId: this.data.editId }
    this.callAdmin('managePoem', data).then(res => {
      wx.hideLoading()
      if (res.result && res.result.success) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        this.setData({ showEditor: false })
        this.loadPoems()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '保存失败'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('保存诗歌失败:', err)
      wx.hideLoading()
      wx.showToast({ title: this.friendlyError(err, '保存失败'), icon: 'none' })
    })
  },
  onDeletePoem(e) {
    if (!this.data.adminPermissions.poemDelete) return this.showPermissionDenied('poemDelete')
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '确认删除', content: '删除后不可恢复，确定删除吗？', success: (res) => {
      if (res.confirm) {
        wx.showLoading({ title: '删除中...' })
        this.callAdmin('managePoem', { action: 'delete', poemId: id }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) { wx.showToast({ title: '删除成功', icon: 'success' }); this.loadPoems() }
        }).catch((err) => {
          console.error('删除诗歌失败:', err)
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '删除失败'), icon: 'none' })
        })
      }
    }})
  },
  toggleRecommend(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    this.callAdmin('managePoem', { action: 'toggleRecommend', poemId: id, recommended: !poem.recommended }).then(r => {
      if (r.result && r.result.success) {
        this.setData({ openMorePoemId: '' })
        this.loadPoems()
      }
    })
  },
  toggleStatus(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    this.callAdmin('managePoem', { action: 'toggleStatus', poemId: id, status: poem.status === 'published' ? 'draft' : 'published' }).then(r => {
      if (r.result && r.result.success) {
        this.setData({ openMorePoemId: '' })
        this.loadPoems()
      }
    })
  },
  onClearBgImage(e) {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.showModal({
      title: '删除背景图片',
      content: `确定删除《${poem.title}》的背景图片吗？`,
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('managePoem', { action: 'clearBgImage', poemId: id }).then(r => {
          if (r.result && r.result.success) {
            wx.showToast({ title: '背景已删除', icon: 'success' })
            this.loadPoems()
            this.loadStats()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '删除失败'), icon: 'none' })
          }
        }).catch((err) => {
          console.error('删除背景图片失败:', err)
          wx.showToast({ title: this.friendlyError(err, '删除失败'), icon: 'none' })
        })
      }
    })
  },
  cancelEdit() { this.setData({ showEditor: false }) },

  // ===== 诗歌专栏管理 =====
  loadPoemColumns() {
    this.callAdmin('managePoem', { action: 'listPoemColumns' }).then(res => {
      if (res.result && res.result.success) {
        this.setData({ poemColumns: res.result.data || [] })
      }
    }).catch(() => {})
  },
  onPoemColumnFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`poemColumnForm.${field}`]: e.detail.value })
  },
  onPoemColumnImageUpload() {
    if (this.data.poemColumnUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const safeName = String(this.data.poemColumnForm.name || '诗歌专栏').trim() || '诗歌专栏'
        const cloudPath = `poem-columns/${safeName}_${Date.now()}.${ext}`
        this.setData({ poemColumnUploading: true })
        wx.showLoading({ title: '上传中...' })
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          wx.hideLoading()
          this.setData({
            'poemColumnForm.imageFileID': uploadRes.fileID,
            poemColumnUploading: false
          })
          wx.showToast({ title: '专栏图已上传', icon: 'success' })
        }).catch((err) => {
          wx.hideLoading()
          this.setData({ poemColumnUploading: false })
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
        })
      }
    })
  },
  onSavePoemColumn() {
    const form = this.data.poemColumnForm
    if (!String(form.name || '').trim()) {
      wx.showToast({ title: '请填写专栏名称', icon: 'none' })
      return
    }
    if (this.data.poemColumnSaving) return
    this.setData({ poemColumnSaving: true })
    wx.showLoading({ title: '保存中...' })
    this.callAdmin('managePoem', {
      action: 'createPoemColumn',
      columnName: form.name,
      columnImageFileID: form.imageFileID
    }).then(res => {
      wx.hideLoading()
      this.setData({ poemColumnSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '专栏已创建', icon: 'success' })
        this.setData({ poemColumnForm: { name: '', imageFileID: '' } })
        this.loadPoemColumns()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '保存失败', 'managePoem'), icon: 'none' })
      }
    }).catch((err) => {
      wx.hideLoading()
      this.setData({ poemColumnSaving: false })
      wx.showToast({ title: this.friendlyError(err, '保存失败', 'managePoem'), icon: 'none' })
    })
  },
  onInitPoemColumn() {
    wx.showModal({
      title: '初始化待分类专栏',
      content: '将自动创建"待分类"专栏，并把所有未分类诗歌归入其中。',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '初始化中...' })
        this.callAdmin('managePoem', { action: 'initDefaultColumn' }).then(result => {
          wx.hideLoading()
          if (result.result && result.result.success) {
            const data = result.result.data || {}
            wx.showToast({ title: `已归入 ${data.movedCount || 0} 首`, icon: 'success' })
            this.loadPoemColumns()
            this.loadPoems()
          } else {
            wx.showToast({ title: this.friendlyError(result.result, '初始化失败', 'managePoem'), icon: 'none' })
          }
        }).catch((err) => {
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '初始化失败', 'managePoem'), icon: 'none' })
        })
      }
    })
  },
  onDeletePoemColumn(e) {
    const columnId = e.currentTarget.dataset.id
    const column = this.data.poemColumns.find(item => item._id === columnId)
    if (!column) return
    wx.showModal({
      title: '删除诗歌专栏',
      content: `确定删除"${column.name}"吗？专栏内有诗歌时不会删除。`,
      confirmText: '删除',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('managePoem', { action: 'deletePoemColumn', columnId }).then(result => {
          if (result.result && result.result.success) {
            wx.showToast({ title: '专栏已删除', icon: 'success' })
            this.loadPoemColumns()
          } else {
            wx.showToast({ title: this.friendlyError(result.result, '删除失败', 'managePoem'), icon: 'none' })
          }
        })
      }
    })
  },
  onEditPoemColumn(e) {
    const columnId = e.currentTarget.dataset.id
    const column = this.data.poemColumns.find(item => item._id === columnId)
    if (!column) return
    this.setData({
      showPoemColumnEditor: true,
      editingPoemColumnId: columnId,
      poemColumnEditForm: {
        name: column.name || '',
        imageFileID: column.imageFileID || column.imageUrl || ''
      }
    })
  },
  onPoemColumnEditFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`poemColumnEditForm.${field}`]: e.detail.value })
  },
  onPoemColumnEditImageUpload() {
    if (this.data.poemColumnEditUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const cloudPath = `poem-columns/edit_${Date.now()}.${ext}`
        this.setData({ poemColumnEditUploading: true })
        wx.showLoading({ title: '上传中...' })
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          wx.hideLoading()
          this.setData({
            'poemColumnEditForm.imageFileID': uploadRes.fileID,
            poemColumnEditUploading: false
          })
          wx.showToast({ title: '封面上传成功', icon: 'success' })
        }).catch((err) => {
          wx.hideLoading()
          this.setData({ poemColumnEditUploading: false })
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
        })
      }
    })
  },
  onUpdatePoemColumn() {
    if (!this.data.adminPermissions.poemEdit) return this.showPermissionDenied('poemEdit')
    const form = this.data.poemColumnEditForm
    const columnId = this.data.editingPoemColumnId
    if (!String(form.name || '').trim()) {
      wx.showToast({ title: '请填写专栏名称', icon: 'none' })
      return
    }
    if (this.data.poemColumnEditSaving) return
    this.setData({ poemColumnEditSaving: true })
    wx.showLoading({ title: '保存中...' })
    this.callAdmin('managePoem', {
      action: 'updatePoemColumn',
      columnId,
      columnName: form.name,
      columnImageFileID: form.imageFileID
    }).then(res => {
      wx.hideLoading()
      this.setData({ poemColumnEditSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '专栏已更新', icon: 'success' })
        this.setData({ showPoemColumnEditor: false })
        this.loadPoemColumns()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '更新失败', 'managePoem'), icon: 'none' })
      }
    }).catch((err) => {
      wx.hideLoading()
      this.setData({ poemColumnEditSaving: false })
      wx.showToast({ title: this.friendlyError(err, '更新失败', 'managePoem'), icon: 'none' })
    })
  },
  cancelPoemColumnEdit() {
    this.setData({ showPoemColumnEditor: false })
  },
  onPoemColumnChange(e) {
    const index = Number(e.detail.value) || 0
    const column = this.data.poemColumns[index]
    if (column) {
      this.setData({
        'form.columnId': column._id,
        selectedPoemColumnName: column.name || ''
      })
    }
  },

  loadPendingImages() {
    this.setData({ imagesLoading: true })
    this.callAdmin('managePoem', { action: 'listPendingBgImages' }).then(res => {
      if (res.result && res.result.success) {
        const pendingImages = (res.result.data || []).map(item => ({
          ...item,
          poemLines: this.formatPreviewLines(item.poemContent || ''),
          bgImageOpacity: Number.isFinite(Number(item.bgImageOpacity)) ? Number(item.bgImageOpacity) : 45,
          bgImageMaskStyle: `opacity: ${(1 - (Number.isFinite(Number(item.bgImageOpacity)) ? Number(item.bgImageOpacity) : 45) / 100).toFixed(2)};`
        }))
        this.setData({ pendingImages, imagesLoading: false })
      } else {
        this.setData({ imagesLoading: false })
        wx.showToast({ title: this.friendlyError(res.result, '读取待审失败'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('读取待审背景失败:', err)
      wx.showToast({ title: this.friendlyError(err, '读取待审失败'), icon: 'none' })
      this.setData({ imagesLoading: false })
    })
  },
  formatPreviewLines(content) {
    return String(content || '')
      .replace(/\r\n/g, '\n')
      .split(/\n+/)
      .map(line => line.trim())
      .filter(Boolean)
      .slice(0, 5)
  },
  onPendingImageOpacityChange(e) {
    const id = e.currentTarget.dataset.id
    const value = Number(e.detail.value) || 0
    const opacity = Math.max(0, Math.min(100, value))
    const pendingImages = this.data.pendingImages.map(item => {
      if (item._id !== id) return item
      return {
        ...item,
        bgImageOpacity: opacity,
        bgImageMaskStyle: `opacity: ${(1 - opacity / 100).toFixed(2)};`
      }
    })
    this.setData({ pendingImages })
  },
  onPendingImagePresetTap(e) {
    const id = e.currentTarget.dataset.id
    const opacity = Number(e.currentTarget.dataset.value) || 45
    const pendingImages = this.data.pendingImages.map(item => {
      if (item._id !== id) return item
      return {
        ...item,
        bgImageOpacity: opacity,
        bgImageMaskStyle: `opacity: ${(1 - opacity / 100).toFixed(2)};`
      }
    })
    this.setData({ pendingImages })
  },
  onApproveImage(e) {
    if (!this.data.adminPermissions.imageReview) return this.showPermissionDenied('imageReview')
    const id = e.currentTarget.dataset.id
    const item = this.data.pendingImages.find(image => image._id === id)
    if (!item || !item.fileID) {
      wx.showToast({ title: '待审图片数据缺失', icon: 'none' })
      return
    }
    if (this.data.publishingImageId) return
    this.setData({ publishingImageId: id })
    this.callAdmin('managePoem', {
        action: 'publishBgImage',
        poemId: item ? item.poemId : id,
        fileID: item ? item.fileID : '',
        bgImageOpacity: item ? item.bgImageOpacity : 45
      }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: '已发布新背景', icon: 'success' })
        console.log('背景图片已发布:', r.result.data)
        this.setData({
          lastPublishedBg: {
            poemTitle: item.poemTitle,
            poemAuthor: item.poemAuthor,
            fileID: item.fileID,
            bgImageOpacity: item.bgImageOpacity
          }
        })
        if (r.result.data && r.result.data.bgImageFileID !== (item && item.fileID)) {
          console.warn('发布后的背景图与审核图不一致:', r.result.data, item)
        }
        this.loadPendingImages()
        this.loadPoems()
        this.loadStats()
      } else {
        wx.showToast({ title: this.friendlyError(r.result, '发布失败'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('背景图片发布失败:', err)
      wx.showToast({ title: this.friendlyError(err, '发布失败'), icon: 'none' })
    }).finally(() => {
      this.setData({ publishingImageId: '' })
    })
  },
  onRejectImage(e) {
    if (!this.data.adminPermissions.imageReview) return this.showPermissionDenied('imageReview')
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除待审图片',
      content: '确定删除这张待审背景图片吗？',
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('managePoem', { action: 'rejectBgImage', submissionId: id }).then(r => {
          if (r.result && r.result.success) {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadPendingImages()
            this.loadStats()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '删除失败'), icon: 'none' })
          }
        }).catch((err) => {
          console.error('删除待审背景失败:', err)
          wx.showToast({ title: this.friendlyError(err, '删除失败'), icon: 'none' })
        })
      }
    })
  },

  loadPendingLetters() {
    this.setData({ lettersLoading: true })
    this.callAdmin('manageLetter', { action: 'listPending' }).then(res => {
      const result = res.result || {}
      if (result.success) {
        this.setData({ pendingLetters: result.data || [] })
      } else {
        wx.showToast({ title: this.friendlyError(result, '读取待审来信失败'), icon: 'none' })
      }
    }).catch(err => {
      wx.showToast({ title: this.friendlyError(err, '读取待审来信失败'), icon: 'none' })
    }).finally(() => this.setData({ lettersLoading: false }))
  },

  onReviewLetter(e) {
    const letterId = e.currentTarget.dataset.id
    const decision = e.currentTarget.dataset.decision
    const item = this.data.pendingLetters.find(letter => letter._id === letterId)
    if (!item || !decision) return
    const isApprove = decision === 'approve'
    wx.showModal({
      title: isApprove ? '公开这封来信' : '退回这封来信',
      content: isApprove ? `确认通过《${item.title}》并公开展示吗？` : `确认退回《${item.title}》吗？`,
      confirmText: isApprove ? '通过并公开' : '确认退回',
      confirmColor: isApprove ? '#2D5016' : '#B65C3A',
      success: modal => {
        if (!modal.confirm || this.data.letterReviewingId) return
        this.setData({ letterReviewingId: letterId })
        this.callAdmin('manageLetter', { action: 'review', letterId, decision }).then(res => {
          const result = res.result || {}
          if (result.success) {
            wx.showToast({ title: isApprove ? '已公开' : '已退回', icon: 'success' })
            this.loadPendingLetters()
          } else {
            wx.showToast({ title: this.friendlyError(result, '审核失败'), icon: 'none' })
          }
        }).catch(err => wx.showToast({ title: this.friendlyError(err, '审核失败'), icon: 'none' }))
          .finally(() => this.setData({ letterReviewingId: '' }))
      }
    })
  },

  // ===== 分类管理 =====
  onAddCategory() {
    const name = this.data.newCategory.trim()
    if (!name) return
    this.callAdmin('manageCategory', { action: 'add', name }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '添加成功', icon: 'success' }); this.setData({ newCategory: '' }); this.loadCategories() }
    })
  },
  onDeleteCategory(e) {
    this.callAdmin('manageCategory', { action: 'delete', categoryId: e.currentTarget.dataset.id }).then(r => {
      if (r.result && r.result.success) { wx.showToast({ title: '已删除', icon: 'success' }); this.loadCategories() }
    })
  },
  loadCategories() {
    this.callAdmin('manageCategory', { action: 'list' }).then(r => {
      if (r.result && r.result.data) this.setData({ categories: r.result.data })
    })
  },

  // ===== 数据统计 =====
  loadStats() {
    wx.cloud.callFunction({ name: 'getStats', data: {} }).then(r => {
      if (r.result) this.setData({ stats: r.result })
    })
  },

  // ===== 绘画管理 =====
  loadArtworks() {
    this.setData({ artworkLoading: true })
    Promise.all([
      this.callAdmin('manageArtwork', { action: 'listColumns' }),
      this.callAdmin('manageArtwork', { action: 'list' })
    ]).then(([columnsRes, res]) => {
      const artworkColumns = columnsRes.result && columnsRes.result.success ? (columnsRes.result.data || []) : []
      if (res.result && res.result.success) {
        const artworks = res.result.data || []
        this.setData({
          artworkColumns,
          artworks,
          artworkLoading: false
        })
        this.syncArtworkFilters(artworks)
      } else {
        this.setData({ artworkLoading: false })
        wx.showToast({ title: this.friendlyError(res.result, '加载绘画失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('加载绘画失败:', err)
      this.setData({ artworkLoading: false })
      wx.showToast({ title: this.friendlyError(err, '加载绘画失败', 'manageArtwork'), icon: 'none' })
    })
  },
  syncArtworkFilters(artworksArg) {
    const artworks = artworksArg || this.data.artworks || []
    const keyword = String(this.data.artworkSearchKeyword || '').trim().toLowerCase()
    const filteredArtworks = artworks.filter(item => !keyword || [item.title, item.author]
      .some(value => String(value || '').toLowerCase().includes(keyword)))
    this.setData({ filteredArtworks })
  },
  onArtworkSearchInput(e) {
    this.setData({ artworkSearchKeyword: e.detail.value || '' })
    this.syncArtworkFilters()
  },
  onColumnFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`columnForm.${field}`]: e.detail.value })
  },
  onColumnImageUpload() {
    if (!this.data.adminPermissions.columnManage) return this.showPermissionDenied('columnManage')
    if (this.data.columnUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const safeName = String(this.data.columnForm.name || '专栏').trim() || '专栏'
        const cloudPath = `artwork-columns/${safeName}_${Date.now()}.${ext}`
        this.setData({ columnUploading: true })
        wx.showLoading({ title: '上传中...' })
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          wx.hideLoading()
          this.setData({
            'columnForm.imageFileID': uploadRes.fileID,
            columnUploading: false
          })
          wx.showToast({ title: '专栏图已上传', icon: 'success' })
        }).catch((err) => {
          console.error('上传专栏图片失败:', err)
          wx.hideLoading()
          this.setData({ columnUploading: false })
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
        })
      }
    })
  },
  onSaveColumn() {
    if (!this.data.adminPermissions.columnManage) return this.showPermissionDenied('columnManage')
    const form = this.data.columnForm
    if (!String(form.name || '').trim()) {
      wx.showToast({ title: '请填写专栏名称', icon: 'none' })
      return
    }
    if (!form.imageFileID) {
      wx.showToast({ title: '请上传专栏图片', icon: 'none' })
      return
    }
    if (this.data.columnSaving) return
    this.setData({ columnSaving: true })
    wx.showLoading({ title: '保存中...' })
    this.callAdmin('manageArtwork', {
        action: 'createColumn',
        columnName: form.name,
        columnImageFileID: form.imageFileID
      }).then(res => {
      wx.hideLoading()
      this.setData({ columnSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '专栏已创建', icon: 'success' })
        this.setData({ columnForm: { name: '', imageFileID: '' } })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '保存失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('保存专栏失败:', err)
      wx.hideLoading()
      this.setData({ columnSaving: false })
      wx.showToast({ title: this.friendlyError(err, '保存失败', 'manageArtwork'), icon: 'none' })
    })
  },
  onDeleteColumn(e) {
    if (!this.data.adminPermissions.columnManage) return this.showPermissionDenied('columnManage')
    const columnId = e.currentTarget.dataset.id
    const column = this.data.artworkColumns.find(item => item._id === columnId)
    if (!column) return
    wx.showModal({
      title: '删除绘画专栏',
      content: `确定删除"${column.name}"吗？专栏内的作品将自动移出。`,
      confirmText: '删除',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('manageArtwork', { action: 'deleteColumn', columnId }).then(result => {
          if (result.result && result.result.success) {
            wx.showToast({ title: '专栏已删除', icon: 'success' })
            this.loadArtworks()
          } else {
            wx.showToast({ title: this.friendlyError(result.result, '删除失败', 'manageArtwork'), icon: 'none' })
          }
        })
      }
    })
  },
  // ===== 绘画专栏详情模式 =====
  enterArtworkColumnDetail(e) {
    const columnId = e.currentTarget.dataset.id || e.currentTarget.dataset.columnId
    const column = this.data.artworkColumns.find(item => item._id === columnId)
    if (!column) return
    this.setData({ artworkColumnDetailMode: true, artworkColumnDetail: column, artworkColumnArtworks: [], artworkColumnArtworksLoading: true })
    this.callAdmin('manageArtwork', { action: 'listArtworksByColumn', columnId }).then(res => {
      if (res.result && res.result.success) {
        this.setData({ artworkColumnArtworks: res.result.data || [], artworkColumnArtworksLoading: false })
      } else {
        this.setData({ artworkColumnArtworksLoading: false })
      }
    }).catch(() => this.setData({ artworkColumnArtworksLoading: false }))
  },
  exitArtworkColumnDetail() {
    this.setData({
      artworkColumnDetailMode: false, artworkColumnDetail: null, artworkColumnArtworks: [],
      artworkAddableArtworks: [], artworkSearchAddableKeyword: ''
    })
  },
  // 从专栏中移出绘画
  onRemoveArtworkFromColumn(e) {
    if (!this.data.adminPermissions.artworkEdit) return this.showPermissionDenied('artworkEdit')
    const artworkId = e.currentTarget.dataset.id
    const columnId = this.data.artworkColumnDetail._id
    const artwork = this.data.artworkColumnArtworks.find(a => a._id === artworkId)
    wx.showModal({
      title: '移出专栏',
      content: `确定将${artwork ? artwork.title : ''}移出"${this.data.artworkColumnDetail.name}"吗？`,
      success: (res) => {
        if (!res.confirm) return
        this.callAdmin('manageArtwork', { action: 'removeArtworksFromColumn', columnId, artworkIds: [artworkId] }).then(r => {
          if (r.result && r.result.success) {
            wx.showToast({ title: '已移出', icon: 'success' })
            this.enterArtworkColumnDetail({ currentTarget: { dataset: { id: columnId } } })
            this.loadArtworks()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '操作失败'), icon: 'none' })
          }
        })
      }
    })
  },
  // 在专栏中删除绘画
  onDeleteArtworkFromColumn(e) {
    if (!this.data.adminPermissions.artworkDelete) return this.showPermissionDenied('artworkDelete')
    const artworkId = e.currentTarget.dataset.id
    const artwork = this.data.artworkColumnArtworks.find(a => a._id === artworkId)
    wx.showModal({
      title: '确认删除',
      content: `确定删除${artwork ? artwork.title : ''}吗？删除后不可恢复。`,
      confirmText: '删除',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '删除中...' })
        this.callAdmin('manageArtwork', { action: 'delete', artworkId }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.enterArtworkColumnDetail({ currentTarget: { dataset: { id: this.data.artworkColumnDetail._id } } })
            this.loadArtworks()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '删除失败'), icon: 'none' })
          }
        }).catch((err) => {
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '删除失败'), icon: 'none' })
        })
      }
    })
  },
  // 搜索可添加的绘画（不在当前专栏的）
  onSearchAddableArtworks(e) {
    const keyword = String(e.detail.value || '').trim().toLowerCase()
    this.setData({ artworkSearchAddableKeyword: keyword })
    if (!keyword) { this.setData({ artworkAddableArtworks: [] }); return }
    const columnId = this.data.artworkColumnDetail._id
    const allArtworks = this.data.artworks || []
    const matched = allArtworks.filter(a => {
      if (a.columnId === columnId) return false
      const kw = keyword
      return [a.title, a.author].some(v => String(v || '').toLowerCase().includes(kw))
    }).slice(0, 30)
    this.setData({ artworkAddableArtworks: matched })
  },
  onClearSearchAddableArtworks() {
    this.setData({ artworkSearchAddableKeyword: '', artworkAddableArtworks: [] })
  },
  onAddArtworkToColumn(e) {
    if (!this.data.adminPermissions.artworkEdit) return this.showPermissionDenied('artworkEdit')
    const artworkId = e.currentTarget.dataset.id
    const columnId = this.data.artworkColumnDetail._id
    this.callAdmin('manageArtwork', { action: 'addArtworksToColumn', columnId, artworkIds: [artworkId] }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: '已添加到专栏', icon: 'success' })
        this.enterArtworkColumnDetail({ currentTarget: { dataset: { id: columnId } } })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(r.result, '添加失败'), icon: 'none' })
      }
    })
  },
  // 编辑绘画专栏名称/封面
  onEditArtworkColumn(e) {
    const columnId = e.currentTarget.dataset.id
    const column = this.data.artworkColumns.find(item => item._id === columnId)
    if (!column) return
    this.setData({
      showArtworkColumnEditor: true,
      editingArtworkColumnId: columnId,
      artworkColumnEditForm: {
        name: column.name || '',
        imageFileID: column.imageFileID || column.imageUrl || ''
      }
    })
  },
  onArtworkColumnEditFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`artworkColumnEditForm.${field}`]: e.detail.value })
  },
  onArtworkColumnEditImageUpload() {
    if (this.data.artworkColumnEditUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const cloudPath = `artwork-columns/edit_${Date.now()}.${ext}`
        this.setData({ artworkColumnEditUploading: true })
        wx.showLoading({ title: '上传中...' })
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          wx.hideLoading()
          this.setData({
            'artworkColumnEditForm.imageFileID': uploadRes.fileID,
            artworkColumnEditUploading: false
          })
          wx.showToast({ title: '封面上传成功', icon: 'success' })
        }).catch((err) => {
          wx.hideLoading()
          this.setData({ artworkColumnEditUploading: false })
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
        })
      }
    })
  },
  onUpdateArtworkColumn() {
    if (!this.data.adminPermissions.columnManage) return this.showPermissionDenied('columnManage')
    const form = this.data.artworkColumnEditForm
    const columnId = this.data.editingArtworkColumnId
    if (!String(form.name || '').trim()) {
      wx.showToast({ title: '请填写专栏名称', icon: 'none' })
      return
    }
    if (this.data.artworkColumnEditSaving) return
    this.setData({ artworkColumnEditSaving: true })
    wx.showLoading({ title: '保存中...' })
    this.callAdmin('manageArtwork', {
      action: 'updateColumn',
      columnId,
      columnName: form.name,
      columnImageFileID: form.imageFileID
    }).then(res => {
      wx.hideLoading()
      this.setData({ artworkColumnEditSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '专栏已更新', icon: 'success' })
        this.setData({ showArtworkColumnEditor: false })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '更新失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch((err) => {
      wx.hideLoading()
      this.setData({ artworkColumnEditSaving: false })
      wx.showToast({ title: this.friendlyError(err, '更新失败', 'manageArtwork'), icon: 'none' })
    })
  },
  cancelArtworkColumnEdit() {
    this.setData({ showArtworkColumnEditor: false })
  },

  onArtworkColumnChange(e) {
    const index = Number(e.detail.value) || 0
    const column = this.data.artworkColumns[index]
    if (column) {
      this.setData({
        'artworkForm.columnId': column._id,
        selectedArtworkColumnName: column.name || ''
      })
    }
  },
  onArtworkFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`artworkForm.${field}`]: e.detail.value })
  },
  onArtworkImageUpload() {
    if (!this.data.adminPermissions.artworkCreate && !this.data.adminPermissions.artworkEdit) {
      return this.showPermissionDenied('artworkCreate')
    }
    if (this.data.artworkUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const safeAuthor = this.safeFilePart(this.data.artworkForm.author || '未命名')
        const safeTitle = this.safeFilePart(this.data.artworkForm.title || '未命名作品')
        const cloudPath = `artworks/${safeAuthor}_${safeTitle}_${Date.now()}.${ext}`
        this.setData({ artworkUploading: true })
        wx.showLoading({ title: '上传中...' })
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          wx.hideLoading()
          this.setData({
            'artworkForm.imageFileID': uploadRes.fileID,
            artworkUploading: false
          })
          wx.showToast({ title: '图片已上传', icon: 'success' })
        }).catch((err) => {
          console.error('上传绘画失败:', err)
          wx.hideLoading()
          this.setData({ artworkUploading: false })
          wx.showToast({ title: this.friendlyError(err, '上传失败'), icon: 'none' })
        })
      }
    })
  },
  onSaveArtwork() {
    const form = this.data.artworkForm
    const isEditing = !!this.data.artworkEditingId
    const requiredPermission = isEditing ? 'artworkEdit' : 'artworkCreate'
    if (!this.data.adminPermissions[requiredPermission]) return this.showPermissionDenied(requiredPermission)
    if (!form.columnId) {
      wx.showToast({ title: '请选择专栏', icon: 'none' })
      return
    }
    if (!form.imageFileID) {
      wx.showToast({ title: '请上传图片', icon: 'none' })
      return
    }
    if (!String(form.title || '').trim()) {
      wx.showToast({ title: '请填写作品名称', icon: 'none' })
      return
    }
    if (!String(form.author || '').trim()) {
      wx.showToast({ title: '请填写作者', icon: 'none' })
      return
    }
    if (this.data.artworkSaving) return

    this.setData({ artworkSaving: true })
    wx.showLoading({ title: '保存中...' })
    this.callAdmin('manageArtwork', {
        action: isEditing ? 'update' : 'create',
        artworkId: this.data.artworkEditingId,
        columnId: form.columnId,
        imageFileID: form.imageFileID,
        title: form.title,
        author: form.author,
        keywords: form.keywords,
        status: isEditing
          ? ((this.data.artworks.find(item => item._id === this.data.artworkEditingId) || {}).status || 'published')
          : 'published'
      }).then(res => {
      wx.hideLoading()
      this.setData({ artworkSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: isEditing ? '绘画已更新' : '绘画已发布', icon: 'success' })
        this.setData({
          artworkEditingId: '',
          artworkForm: { columnId: form.columnId, imageFileID: '', title: '', author: form.author, keywords: '' }
        })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '保存失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch((err) => {
      console.error('保存绘画失败:', err)
      wx.hideLoading()
      this.setData({ artworkSaving: false })
      wx.showToast({ title: this.friendlyError(err, '保存失败', 'manageArtwork'), icon: 'none' })
    })
  },
  onResetArtworkForm() {
    this.setData({
      artworkForm: { columnId: '', imageFileID: '', title: '', author: '', keywords: '' },
      artworkEditingId: '',
      selectedArtworkColumnName: ''
    })
  },
  onEditArtwork(e) {
    if (!this.data.adminPermissions.artworkEdit) return this.showPermissionDenied('artworkEdit')
    const artwork = this.data.artworks.find(item => item._id === e.currentTarget.dataset.id)
    if (!artwork) return
    this.setData({
      artworkEditingId: artwork._id,
      artworkScrollIntoView: 'artwork-editor',
      artworkBatchMode: false,
      selectedArtworkColumnName: artwork.columnName || '',
      artworkForm: {
        columnId: artwork.columnId || '',
        imageFileID: artwork.imageFileID || artwork.imageUrl || '',
        title: artwork.title || '',
        author: artwork.author || '',
        keywords: artwork.keywordText || (artwork.keywords || []).join(' ')
      }
    })
    setTimeout(() => this.setData({ artworkScrollIntoView: '' }), 500)
  },
  onToggleArtworkBatchMode() {
    if (!this.data.adminPermissions.artworkCreate) return this.showPermissionDenied('artworkCreate')
    const next = !this.data.artworkBatchMode
    this.setData({
      artworkBatchMode: next,
      artworkEditingId: '',
      batchArtworkForm: next ? {
        columnId: this.data.artworkForm.columnId || this.data.batchArtworkForm.columnId,
        author: this.data.artworkForm.author || this.data.batchArtworkForm.author,
        keywords: this.data.batchArtworkForm.keywords || ''
      } : this.data.batchArtworkForm,
      selectedBatchColumnName: next ? (this.data.selectedArtworkColumnName || this.data.selectedBatchColumnName) : this.data.selectedBatchColumnName
    })
  },
  onBatchArtworkFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`batchArtworkForm.${field}`]: e.detail.value })
  },
  onBatchArtworkColumnChange(e) {
    const column = this.data.artworkColumns[Number(e.detail.value) || 0]
    if (!column) return
    this.setData({
      'batchArtworkForm.columnId': column._id,
      selectedBatchColumnName: column.name || ''
    })
  },
  onArtworkBatchImageUpload() {
    if (!this.data.adminPermissions.artworkCreate) return this.showPermissionDenied('artworkCreate')
    const available = 20 - this.data.artworkBatchItems.length
    if (available <= 0) {
      wx.showToast({ title: '单次最多20幅作品', icon: 'none' })
      return
    }
    wx.chooseImage({
      count: Math.min(9, available),
      sizeType: ['compressed'],
      success: (res) => {
        const now = Date.now()
        const nextItems = (res.tempFilePaths || []).map((tempFilePath, index) => ({
          clientId: `art_${now}_${index}`,
          tempFilePath,
          title: '',
          keywords: ''
        }))
        this.setData({ artworkBatchItems: [...this.data.artworkBatchItems, ...nextItems] })
      }
    })
  },
  onBatchArtworkItemChange(e) {
    const id = e.currentTarget.dataset.id
    const field = e.currentTarget.dataset.field
    const artworkBatchItems = this.data.artworkBatchItems.map(item => item.clientId === id
      ? { ...item, [field]: e.detail.value }
      : item)
    this.setData({ artworkBatchItems })
  },
  onRemoveBatchArtwork(e) {
    const id = e.currentTarget.dataset.id
    this.setData({ artworkBatchItems: this.data.artworkBatchItems.filter(item => item.clientId !== id) })
  },
  uploadBatchArtwork(item, author, index) {
    const ext = item.tempFilePath.split('.').pop() || 'jpg'
    const cloudPath = `artworks/${this.safeFilePart(author)}_${this.safeFilePart(item.title)}_${Date.now()}_${index}.${ext}`
    return wx.cloud.uploadFile({ cloudPath, filePath: item.tempFilePath })
  },
  uploadBatchArtworks(items, form) {
    const uploadedItems = []
    return items.reduce((chain, item, index) => chain.then(() => {
      wx.showLoading({ title: `上传${index + 1}/${items.length}` })
      return this.uploadBatchArtwork(item, form.author, index).then(result => {
        uploadedItems.push({ title: item.title, keywords: item.keywords || form.keywords, imageFileID: result.fileID })
      })
    }), Promise.resolve()).then(() => uploadedItems).catch(err => {
      const fileList = uploadedItems.map(item => item.imageFileID).filter(Boolean)
      if (!fileList.length) throw err
      return wx.cloud.deleteFile({ fileList }).catch(() => {}).then(() => { throw err })
    })
  },
  onSaveArtworkBatch() {
    if (!this.data.adminPermissions.artworkCreate) return this.showPermissionDenied('artworkCreate')
    const form = this.data.batchArtworkForm
    const items = this.data.artworkBatchItems
    if (!form.columnId) return wx.showToast({ title: '请选择专栏', icon: 'none' })
    if (!String(form.author || '').trim()) return wx.showToast({ title: '请填写作者', icon: 'none' })
    if (!items.length) return wx.showToast({ title: '请选择作品图片', icon: 'none' })
    const missingIndex = items.findIndex(item => !String(item.title || '').trim())
    if (missingIndex > -1) return wx.showToast({ title: `请填写第${missingIndex + 1}幅作品名称`, icon: 'none' })
    if (this.data.artworkBatchSaving) return

    this.setData({ artworkBatchSaving: true })
    wx.showLoading({ title: `上传0/${items.length}` })
    this.uploadBatchArtworks(items, form).then(uploadedItems => {
      wx.showLoading({ title: '写入作品...' })
      return this.callAdmin('manageArtwork', {
        action: 'batchCreate',
        columnId: form.columnId,
        author: form.author,
        keywords: form.keywords,
        artworks: uploadedItems
      })
    }).then(res => {
      wx.hideLoading()
      if (res.result && res.result.success) {
        wx.showToast({ title: `已导入${res.result.successCount || items.length}幅`, icon: 'success' })
        this.setData({ artworkBatchItems: [] })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '批量导入失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch(err => {
      wx.hideLoading()
      wx.showToast({ title: this.friendlyError(err, '批量导入失败', 'manageArtwork'), icon: 'none' })
    }).finally(() => {
      this.setData({ artworkBatchSaving: false })
    })
  },
  safeFilePart(value) {
    return String(value || '未命名').trim().replace(/[\\/:*?"<>|]/g, '_').slice(0, 40) || '未命名'
  },
  onDeleteArtwork(e) {
    if (!this.data.adminPermissions.artworkDelete) return this.showPermissionDenied('artworkDelete')
    const id = e.currentTarget.dataset.id
    const artwork = this.data.artworks.find(item => item._id === id)
    wx.showModal({
      title: '删除绘画作品',
      content: `确定删除${artwork && artwork.author ? artwork.author : '这位同学'}的绘画作品吗？`,
      confirmText: '删除',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '删除中...' })
        this.callAdmin('manageArtwork', { action: 'delete', artworkId: id }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) {
            wx.showToast({ title: '已删除', icon: 'success' })
            this.loadArtworks()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '删除失败', 'manageArtwork'), icon: 'none' })
          }
        }).catch((err) => {
          console.error('删除绘画失败:', err)
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '删除失败', 'manageArtwork'), icon: 'none' })
        })
      }
    })
  },
  onToggleArtworkStatus(e) {
    if (!this.data.adminPermissions.artworkEdit) return this.showPermissionDenied('artworkEdit')
    const id = e.currentTarget.dataset.id
    const artwork = this.data.artworks.find(item => item._id === id)
    if (!artwork) return
    const nextStatus = artwork.status === 'draft' ? 'published' : 'draft'
    this.callAdmin('manageArtwork', { action: 'toggleStatus', artworkId: id, status: nextStatus }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: nextStatus === 'draft' ? '已下架' : '已上架', icon: 'success' })
        this.loadArtworks()
      } else {
        wx.showToast({ title: this.friendlyError(r.result, '操作失败', 'manageArtwork'), icon: 'none' })
      }
    }).catch((err) => {
      wx.showToast({ title: this.friendlyError(err, '操作失败', 'manageArtwork'), icon: 'none' })
    })
  },
  jumpToImageAudit() {
    if (!this.data.adminPermissions.imageReview) return this.showPermissionDenied('imageReview')
    this.setData({ activeTab: 1 })
    this.loadPendingImages()
    this.loadPoems()
  },
  onResetEngagementStats() {
    if (!this.data.adminPermissions.statsReset) return this.showPermissionDenied('statsReset')
    wx.showModal({
      title: '清空测试统计',
      content: '将清零所有诗歌的浏览量、点赞数，以及朗读点赞数；不会删除诗歌、评论和录音。确定继续吗？',
      confirmText: '清空',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '清理中...' })
        this.callAdmin('managePoem', { action: 'resetEngagementStats' }).then(r => {
          wx.hideLoading()
          if (r.result && r.result.success) {
            app.globalData.likedPoems = []
            app.globalData.likedRecordings = []
            app.globalData.engagementResetAt = Date.now()
            wx.setStorageSync('likedPoems', [])
            wx.setStorageSync('likedRecordings', [])
            wx.showToast({ title: '已清空统计', icon: 'success' })
            this.loadStats()
            this.loadPoems()
          } else {
            wx.showToast({ title: this.friendlyError(r.result, '清理失败'), icon: 'none' })
          }
        }).catch((err) => {
          console.error('清空测试统计失败:', err)
          wx.hideLoading()
          wx.showToast({ title: this.friendlyError(err, '清理失败'), icon: 'none' })
        })
      }
    })
  },
  friendlyError(err, fallback, functionName = 'managePoem') {
    const raw = err && (err.message || err.errMsg || err.errorMessage)
      ? String(err.message || err.errMsg || err.errorMessage)
      : ''
    if (raw.includes('cloud function') || raw.includes('FunctionName') || raw.includes('not found')) {
      return '云函数未部署'
    }
    if (raw.includes('未知操作') || raw.includes('unknown action')) {
      return `请重新部署${functionName}`
    }
    if (raw.includes('AUTH_REQUIRED')) {
      return '登录已过期，请重新登录'
    }
    if (raw.includes('PERMISSION_DENIED') || raw.includes('permission') || raw.includes('access')) {
      return '当前管理员没有此权限'
    }
    if (raw.includes('timeout') || raw.includes('network')) {
      return '网络超时，请重试'
    }
    return String((err && err.message) || fallback || '操作失败').slice(0, 20)
  },

  permissionLabel(permission) {
    const option = PERMISSION_OPTIONS.find(item => item.key === permission)
    return option ? option.label : '所需操作'
  },
  showPermissionDenied(permission) {
    const label = this.permissionLabel(permission)
    wx.showModal({
      title: '需要申请权限',
      content: `当前账号没有"${label}"权限，可向超级管理员提交申请。`,
      editable: true,
      placeholderText: '申请说明（可选）',
      confirmText: '提交申请',
      success: (res) => {
        if (res.confirm) this.submitPermissionRequest(permission, res.content || '')
      }
    })
  },
  onRequestPermission(e) {
    this.showPermissionDenied(e.currentTarget.dataset.permission)
  },
  submitPermissionRequest(permission, reason) {
    this.callAdmin('manageAdmin', { action: 'requestPermission', permission, reason }).then(res => {
      if (res.result && res.result.success) {
        wx.showToast({ title: '权限申请已提交', icon: 'success' })
      } else {
        wx.showToast({ title: this.friendlyError(res.result, '申请失败', 'manageAdmin'), icon: 'none' })
      }
    }).catch(err => {
      wx.showToast({ title: this.friendlyError(err, '申请失败', 'manageAdmin'), icon: 'none' })
    })
  },

  // ===== 管理员管理 =====
  loadAdmins() {
    if (!this.data.canManageAdmins) return
    this.callAdmin('manageAdmin', { action: 'list' }).then(r => {
      if (r.result && r.result.success) this.setData({ admins: r.result.data || [] })
    })
  },
  loadPermissionRequests() {
    if (this.data.adminRole !== 'super_admin') return
    this.callAdmin('manageAdmin', { action: 'listRequests' }).then(r => {
      if (r.result && r.result.success) {
        const permissionRequests = (r.result.data || []).map(item => ({
          ...item,
          permissionLabel: this.permissionLabel(item.permission)
        }))
        this.setData({ permissionRequests })
      }
    })
  },
  onNewAdmin() {
    const permissions = permissionPreset('contributor')
    this.setData({
      showAdminEditor: true,
      editingAdminId: '',
      editingAdminRole: 'admin',
      adminForm: { username: '', name: '', password: '', preset: 'contributor', permissions },
      adminPermissionOptions: this.buildAdminPermissionOptions(permissions)
    })
  },
  onEditAdmin(e) {
    const id = e.currentTarget.dataset.id
    const admin = this.data.admins.find(a => a._id === id)
    if (!admin) return
    if (admin.role === 'super_admin' && (this.data.adminRole !== 'super_admin' || admin._id !== this.data.adminId)) {
      wx.showToast({ title: '超级管理员账号不可在此修改', icon: 'none' })
      return
    }
    const permissions = { ...permissionPreset('custom'), ...(admin.permissions || {}) }
    const preset = this.detectPermissionPreset(permissions)
    this.setData({
      showAdminEditor: true,
      editingAdminId: id,
      editingAdminRole: admin.role || 'admin',
      adminForm: { username: admin.username || '', name: admin.name || '', password: '', preset, permissions },
      adminPermissionOptions: this.buildAdminPermissionOptions(permissions)
    })
  },
  onAdminFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`adminForm.${field}`]: e.detail.value })
  },
  buildAdminPermissionOptions(permissions) {
    return PERMISSION_OPTIONS.map(item => ({ ...item, checked: !!permissions[item.key] }))
  },
  detectPermissionPreset(permissions) {
    const contributor = permissionPreset('contributor')
    const manager = permissionPreset('content_manager')
    const matches = expected => PERMISSION_OPTIONS.every(item => !!permissions[item.key] === !!expected[item.key])
    if (matches(contributor)) return 'contributor'
    if (matches(manager)) return 'content_manager'
    return 'custom'
  },
  onAdminPresetChange(e) {
    const preset = ['contributor', 'content_manager', 'custom'][Number(e.detail.value) || 0]
    if (preset === 'custom') {
      this.setData({ 'adminForm.preset': 'custom' })
      return
    }
    const permissions = permissionPreset(preset)
    this.setData({
      'adminForm.preset': preset,
      'adminForm.permissions': permissions,
      adminPermissionOptions: this.buildAdminPermissionOptions(permissions)
    })
  },
  onAdminPermissionToggle(e) {
    const key = e.currentTarget.dataset.key
    const option = PERMISSION_OPTIONS.find(item => item.key === key)
    if (!option || (option.superOnly && this.data.adminRole !== 'super_admin')) return
    const permissions = { ...this.data.adminForm.permissions, [key]: !!e.detail.value }
    this.setData({
      'adminForm.preset': 'custom',
      'adminForm.permissions': permissions,
      adminPermissionOptions: this.buildAdminPermissionOptions(permissions)
    })
  },
  onSaveAdmin() {
    const form = this.data.adminForm
    if (!String(form.username || '').trim()) { wx.showToast({ title: '请输入管理员账号', icon: 'none' }); return }
    if (!String(form.name || '').trim()) { wx.showToast({ title: '请输入管理员名称', icon: 'none' }); return }
    if (!this.data.editingAdminId && !form.password) { wx.showToast({ title: '请输入密码', icon: 'none' }); return }
    const data = {
      action: this.data.editingAdminId ? 'update' : 'add',
      adminId: this.data.editingAdminId,
      username: form.username,
      name: form.name,
      permissions: form.permissions
    }
    if (form.password) data.password = form.password
    this.callAdmin('manageAdmin', data).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        this.setData({ showAdminEditor: false })
        if (this.data.editingAdminId === this.data.adminId && form.password) {
          this.clearAdminSession()
          setTimeout(() => wx.redirectTo({ url: '/pages/admin/login' }), 500)
          return
        }
        if (this.data.editingAdminId === this.data.adminId) {
          this.setData({ adminUsername: form.username, adminName: form.name })
          wx.setStorageSync('adminUsername', form.username)
          wx.setStorageSync('adminName', form.name)
        }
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
        this.callAdmin('manageAdmin', { action: 'delete', adminId: id }).then(r => {
          if (r.result && r.result.success) { wx.showToast({ title: '已删除', icon: 'success' }); this.loadAdmins() }
          else { wx.showToast({ title: r.result ? r.result.message : '失败', icon: 'none' }) }
        })
      }
    }})
  },
  onReviewPermissionRequest(e) {
    if (this.data.adminRole !== 'super_admin') return
    const requestId = e.currentTarget.dataset.id
    const decision = e.currentTarget.dataset.decision
    this.callAdmin('manageAdmin', { action: 'reviewRequest', requestId, decision }).then(r => {
      if (r.result && r.result.success) {
        wx.showToast({ title: decision === 'approve' ? '权限已授予' : '申请已驳回', icon: 'success' })
        this.loadPermissionRequests()
        this.loadAdmins()
      } else {
        wx.showToast({ title: this.friendlyError(r.result, '审批失败', 'manageAdmin'), icon: 'none' })
      }
    })
  },
  cancelAdminEdit() { this.setData({ showAdminEditor: false }) },

  // ===== 退出登录 =====
  onLogout() {
    const adminToken = wx.getStorageSync('adminToken')
    if (adminToken) {
      wx.cloud.callFunction({ name: 'adminVerify', data: { action: 'logout', adminToken } }).catch(() => {})
    }
    this.clearAdminSession()
    wx.navigateBack()
  }
})
