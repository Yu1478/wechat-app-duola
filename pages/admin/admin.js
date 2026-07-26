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
    filteredPoems: [],
    bgPoems: [],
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
    publishingImageId: '',
    lastPublishedBg: null,
    imagesLoading: true,
    // 绘画管理
    artworks: [],
    artworkLoading: false,
    artworkUploading: false,
    artworkSaving: false,
    artworkColumns: [],
    columnUploading: false,
    columnSaving: false,
    columnForm: { name: '', imageFileID: '' },
    selectedArtworkColumnName: '',
    artworkForm: { columnId: '', imageFileID: '', author: '', keywords: '' },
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
    this.loadStats()
  },
  switchTab(e) {
    const idx = parseInt(e.currentTarget.dataset.index)
    this.setData({ activeTab: idx })
    if (idx === 0) this.loadPoems()
    if (idx === 1) {
      this.loadPendingImages()
      this.loadPoems()
    }
    if (idx === 2) this.loadArtworks()
    if (idx === 3) this.loadStats()
    if (idx === 4 && this.data.adminRole === 'super_admin') this.loadAdmins()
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
    // 用标题和作者生成云存储路径，便于管理员后续排查。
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
    wx.showLoading({ title: '保存中...' })
    const data = { ...form, age: parseInt(form.age) || 0, action: this.data.isEditing ? 'update' : 'create', poemId: this.data.editId }
    wx.cloud.callFunction({ name: 'managePoem', data }).then(res => {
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
    const id = e.currentTarget.dataset.id
    wx.showModal({ title: '确认删除', content: '删除后不可恢复，确定删除吗？', success: (res) => {
      if (res.confirm) {
        wx.showLoading({ title: '删除中...' })
        wx.cloud.callFunction({ name: 'managePoem', data: { action: 'delete', poemId: id } }).then(r => {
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
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.cloud.callFunction({ name: 'managePoem', data: { action: 'toggleRecommend', poemId: id, recommended: !poem.recommended } }).then(r => {
      if (r.result && r.result.success) {
        this.setData({ openMorePoemId: '' })
        this.loadPoems()
      }
    })
  },
  toggleStatus(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.cloud.callFunction({ name: 'managePoem', data: { action: 'toggleStatus', poemId: id, status: poem.status === 'published' ? 'draft' : 'published' } }).then(r => {
      if (r.result && r.result.success) {
        this.setData({ openMorePoemId: '' })
        this.loadPoems()
      }
    })
  },
  onClearBgImage(e) {
    const id = e.currentTarget.dataset.id
    const poem = this.data.poems.find(p => p._id === id)
    if (!poem) return
    wx.showModal({
      title: '删除背景图片',
      content: `确定删除《${poem.title}》的背景图片吗？`,
      success: (res) => {
        if (!res.confirm) return
        wx.cloud.callFunction({
          name: 'managePoem',
          data: { action: 'clearBgImage', poemId: id }
        }).then(r => {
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

  loadPendingImages() {
    this.setData({ imagesLoading: true })
    wx.cloud.callFunction({ name: 'managePoem', data: { action: 'listPendingBgImages' } }).then(res => {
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
    const id = e.currentTarget.dataset.id
    const item = this.data.pendingImages.find(image => image._id === id)
    if (!item || !item.fileID) {
      wx.showToast({ title: '待审图片数据缺失', icon: 'none' })
      return
    }
    if (this.data.publishingImageId) return
    this.setData({ publishingImageId: id })
    wx.cloud.callFunction({
      name: 'managePoem',
      data: {
        action: 'publishBgImage',
        poemId: item ? item.poemId : id,
        fileID: item ? item.fileID : '',
        bgImageOpacity: item ? item.bgImageOpacity : 45
      }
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
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除待审图片',
      content: '确定删除这张待审背景图片吗？',
      success: (res) => {
        if (!res.confirm) return
        wx.cloud.callFunction({ name: 'managePoem', data: { action: 'rejectBgImage', submissionId: id } }).then(r => {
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

  // ===== 绘画管理 =====
  loadArtworks() {
    this.setData({ artworkLoading: true })
    Promise.all([
      wx.cloud.callFunction({ name: 'manageArtwork', data: { action: 'listColumns' } }),
      wx.cloud.callFunction({
      name: 'manageArtwork',
      data: { action: 'list' }
      })
    ]).then(([columnsRes, res]) => {
      const artworkColumns = columnsRes.result && columnsRes.result.success ? (columnsRes.result.data || []) : []
      if (res.result && res.result.success) {
        this.setData({
          artworkColumns,
          artworks: res.result.data || [],
          artworkLoading: false
        })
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
  onColumnFormChange(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`columnForm.${field}`]: e.detail.value })
  },
  onColumnImageUpload() {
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
    wx.cloud.callFunction({
      name: 'manageArtwork',
      data: {
        action: 'createColumn',
        columnName: form.name,
        columnImageFileID: form.imageFileID
      }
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
    if (this.data.artworkUploading) return
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        const ext = filePath.split('.').pop() || 'jpg'
        const safeAuthor = String(this.data.artworkForm.author || '未命名').trim() || '未命名'
        const cloudPath = `artworks/${safeAuthor}_${Date.now()}.${ext}`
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
    if (!form.columnId) {
      wx.showToast({ title: '请选择专栏', icon: 'none' })
      return
    }
    if (!form.imageFileID) {
      wx.showToast({ title: '请上传图片', icon: 'none' })
      return
    }
    if (!String(form.author || '').trim()) {
      wx.showToast({ title: '请填写作者', icon: 'none' })
      return
    }
    if (!String(form.keywords || '').trim()) {
      wx.showToast({ title: '请填写关键词', icon: 'none' })
      return
    }
    if (this.data.artworkSaving) return

    this.setData({ artworkSaving: true })
    wx.showLoading({ title: '保存中...' })
    wx.cloud.callFunction({
      name: 'manageArtwork',
      data: {
        action: 'create',
        columnId: form.columnId,
        imageFileID: form.imageFileID,
        author: form.author,
        keywords: form.keywords,
        status: 'published'
      }
    }).then(res => {
      wx.hideLoading()
      this.setData({ artworkSaving: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '绘画已发布', icon: 'success' })
        this.setData({ artworkForm: { columnId: form.columnId, imageFileID: '', author: '', keywords: '' } })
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
      artworkForm: { columnId: '', imageFileID: '', author: '', keywords: '' },
      selectedArtworkColumnName: ''
    })
  },
  onDeleteArtwork(e) {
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
        wx.cloud.callFunction({
          name: 'manageArtwork',
          data: { action: 'delete', artworkId: id }
        }).then(r => {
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
    const id = e.currentTarget.dataset.id
    const artwork = this.data.artworks.find(item => item._id === id)
    if (!artwork) return
    const nextStatus = artwork.status === 'draft' ? 'published' : 'draft'
    wx.cloud.callFunction({
      name: 'manageArtwork',
      data: { action: 'toggleStatus', artworkId: id, status: nextStatus }
    }).then(r => {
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
    this.setData({ activeTab: 1 })
    this.loadPendingImages()
    this.loadPoems()
  },
  onResetEngagementStats() {
    wx.showModal({
      title: '清空测试统计',
      content: '将清零所有诗歌的浏览量、点赞数，以及朗读点赞数；不会删除诗歌、评论和录音。确定继续吗？',
      confirmText: '清空',
      confirmColor: '#C62828',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '清理中...' })
        wx.cloud.callFunction({
          name: 'managePoem',
          data: { action: 'resetEngagementStats' }
        }).then(r => {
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
    if (raw.includes('permission') || raw.includes('auth') || raw.includes('access')) {
      return '权限不足，请用管理员账号'
    }
    if (raw.includes('timeout') || raw.includes('network')) {
      return '网络超时，请重试'
    }
    return String((err && err.message) || fallback || '操作失败').slice(0, 20)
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
