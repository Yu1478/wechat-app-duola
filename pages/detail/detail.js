// pages/detail/detail.js
const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    poem: null,
    liked: false,
    commentText: '',
    comments: [],
    loading: true,
    submitting: false,
    // 朗读
    isRecording: false,
    audioFileID: '',
    audioPlaying: false,
    // 背景图
    bgImageFileID: '',
    bgUploading: false
  },
  recorderManager: null,
  audioContext: null,

  onLoad(options) {
    const id = options.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    this.initRecorder()
    this.loadPoemDetail(id)
  },

  onUnload() {
    if (this.recorderManager) this.recorderManager.stop()
    if (this.audioContext) this.audioContext.stop()
  },

  initRecorder() {
    this.recorderManager = wx.getRecorderManager()
    this.recorderManager.onStop((res) => {
      if (res.tempFilePath) {
        this.uploadAudio(res.tempFilePath)
      }
    })
    this.recorderManager.onError((err) => {
      console.error('录音失败:', err)
      this.setData({ isRecording: false })
      wx.showToast({ title: '录音失败', icon: 'none' })
    })
    this.audioContext = wx.createInnerAudioContext()
    this.audioContext.onEnded(() => { this.setData({ audioPlaying: false }) })
    this.audioContext.onError(() => { this.setData({ audioPlaying: false }) })
  },

  loadPoemDetail(id) {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoemDetail',
      data: { poemId: id }
    }).then(res => {
      if (res.result && res.result.data) {
        const poem = res.result.data
        this.setData({
          poem,
          loading: false,
          audioFileID: poem.audioFileID || '',
          bgImageFileID: poem.bgImageFileID || ''
        })
        const likedList = app.globalData.likedPoems || []
        this.setData({ liked: likedList.includes(id) })
        this.incrementView(id)
      } else {
        this.setData({ loading: false })
        wx.showToast({ title: '诗歌不存在', icon: 'none' })
      }
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  incrementView(id) {
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'getPoems', data: { action: 'incrementView', poemId: id } })
    } catch(e) {}
  },

  // ===== 朗读功能 =====
  toggleRecording() {
    if (this.data.isRecording) {
      this.recorderManager.stop()
      this.setData({ isRecording: false })
      wx.showToast({ title: '录音已停止', icon: 'none' })
    } else {
      wx.authorize({
        scope: 'scope.record',
        success: () => {
          this.setData({ isRecording: true })
          this.recorderManager.start({
            duration: 60000,
            sampleRate: 16000,
            numberOfChannels: 1,
            encodeBitRate: 96000,
            format: 'mp3'
          })
          wx.showToast({ title: '开始录音', icon: 'none' })
        },
        fail: () => {
          wx.showToast({ title: '请授权录音权限', icon: 'none' })
        }
      })
    }
  },

  uploadAudio(filePath) {
    wx.showLoading({ title: '上传录音...' })
    const cloudPath = `audio/${this.data.poem._id}_${Date.now()}.mp3`
    wx.cloud.uploadFile({ cloudPath, filePath }).then(res => {
      this.setData({ audioFileID: res.fileID })
      // 更新诗歌的 audioFileID
      wx.cloud.callFunction({
        name: 'managePoem',
        data: { action: 'update', poemId: this.data.poem._id, audioFileID: res.fileID }
      })
      wx.hideLoading()
      wx.showToast({ title: '上传成功', icon: 'success' })
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '上传失败', icon: 'none' })
    })
  },

  playAudio() {
    if (this.data.audioPlaying) {
      this.audioContext.stop()
      this.setData({ audioPlaying: false })
      return
    }
    if (!this.data.audioFileID) {
      wx.showToast({ title: '暂无朗读录音', icon: 'none' })
      return
    }
    wx.cloud.getTempFileURL({ fileList: [this.data.audioFileID] }).then(res => {
      if (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) {
        this.audioContext.src = res.fileList[0].tempFileURL
        this.audioContext.play()
        this.setData({ audioPlaying: true })
      }
    })
  },

  // ===== 背景图上传 =====
  uploadBgImage() {
    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        this.setData({ bgUploading: true })
        wx.showLoading({ title: '上传背景图...' })
        const cloudPath = `bgimages/${this.data.poem._id}_${Date.now()}.${filePath.split('.').pop()}`
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          this.setData({ bgImageFileID: uploadRes.fileID, bgUploading: false })
          wx.cloud.callFunction({
            name: 'managePoem',
            data: { action: 'update', poemId: this.data.poem._id, bgImageFileID: uploadRes.fileID }
          })
          wx.hideLoading()
          wx.showToast({ title: '背景图已上传', icon: 'success' })
        }).catch(() => {
          this.setData({ bgUploading: false })
          wx.hideLoading()
          wx.showToast({ title: '上传失败', icon: 'none' })
        })
      }
    })
  },

  // ===== 点赞 =====
  toggleLike() {
    const { poem, liked } = this.data
    if (!poem) return
    const likedList = app.globalData.likedPoems || []
    let newLiked = !liked
    let newLikes = poem.likes || 0
    if (newLiked) { newLikes++; likedList.push(poem._id) }
    else { newLikes = Math.max(0, newLikes - 1); const idx = likedList.indexOf(poem._id); if (idx > -1) likedList.splice(idx, 1) }
    app.globalData.likedPoems = likedList
    wx.setStorageSync('likedPoems', likedList)
    this.setData({ liked: newLiked, 'poem.likes': newLikes })
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'likePoem', data: { poemId: poem._id, liked: newLiked } }).catch(() => {})
    } catch(e) {}
  },

  // ===== 评论 =====
  onCommentInput(e) { this.setData({ commentText: e.detail.value }) },
  submitComment() {
    const { commentText, poem } = this.data
    if (!commentText.trim()) { wx.showToast({ title: '请输入评论内容', icon: 'none' }); return }
    if (!poem) return
    this.setData({ submitting: true })
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'addComment', data: { poemId: poem._id, content: commentText.trim() } }).then(res => {
        this.setData({ submitting: false, commentText: '' })
        wx.showToast({ title: '提交成功，等待审核', icon: 'none', duration: 2000 })
      }).catch(() => { this.setData({ submitting: false }); wx.showToast({ title: '提交失败', icon: 'none' }) })
    } catch(e) { this.setData({ submitting: false }); wx.showToast({ title: '请开通云开发后使用评论功能', icon: 'none' }) }
  },

  onShareAppMessage() {
    const poem = this.data.poem
    if (!poem) return {}
    return { title: `${poem.title} - ${poem.author}`, path: `/pages/detail/detail?id=${poem._id}` }
  },
  onShareTimeline() {
    const poem = this.data.poem
    if (!poem) return {}
    return { title: `${poem.title} - ${poem.author}` }
  }
})
