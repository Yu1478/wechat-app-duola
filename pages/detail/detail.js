// pages/detail/detail.js
const app = getApp()
const { callLocal } = require('../../utils/localData')

Page({
  data: {
    poemId: '',
    poem: null,
    poemLines: [],
    liked: false,
    commentText: '',
    canSubmitComment: false,
    comments: [],
    commentsLoading: true,
    commentNotice: '',
    recordings: [],
    recordingsLoading: true,
    showRecordingsPanel: false,
    showAllRecordings: false,
    pendingRecordingPath: '',
    uploadingRecording: false,
    playingRecordingId: '',
    loading: true,
    submitting: false,
    ageText: '',
    // 朗读
    isRecording: false,
    audioPlaying: false,
    // 背景图
    bgImageFileID: '',
    displayBgImage: '',
    bgImageMaskStyle: 'opacity: 0.55;',
    bgUploading: false,
    imageSubmissionNotice: '',
    shareOpenType: '',
    seenEngagementResetAt: 0
  },
  recorderManager: null,
  audioContext: null,

  onLoad(options) {
    const id = options.id
    if (!id) {
      wx.showToast({ title: '参数错误', icon: 'none' })
      return
    }
    this.setData({ poemId: id })
    this.initRecorder()
    this.loadPoemDetail(id)
  },

  onShow() {
    this.enableShareMenus()
    this.syncEngagementReset()
    if (this.data.poemId && this.data.poem) {
      this.loadPoemDetail(this.data.poemId, { skipView: true })
    }
  },

  enableShareMenus() {
    wx.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  },

  onUnload() {
    if (this.recorderManager && this.data.isRecording) this.recorderManager.stop()
    if (this.audioContext) this.audioContext.stop()
  },

  initRecorder() {
    this.recorderManager = wx.getRecorderManager()
    this.recorderManager.onStop((res) => {
      if (res.tempFilePath) {
        this.setData({
          pendingRecordingPath: res.tempFilePath,
          showRecordingsPanel: true
        })
        wx.showToast({ title: '录音已保存，试听后发布', icon: 'none' })
      }
    })
    this.recorderManager.onError((err) => {
      console.error('录音失败:', err)
      this.setData({ isRecording: false })
      wx.showToast({ title: '录音失败', icon: 'none' })
    })
    this.audioContext = wx.createInnerAudioContext()
    this.audioContext.onEnded(() => { this.setData({ audioPlaying: false, playingRecordingId: '' }) })
    this.audioContext.onError(() => { this.setData({ audioPlaying: false, playingRecordingId: '' }) })
  },

  loadPoemDetail(id, options = {}) {
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getPoemDetail',
      data: { poemId: id }
    }).then(res => {
      if (res.result && res.result.data) {
        const poem = res.result.data
        this.setData({
          poem,
          poemLines: this.formatPoemLines(poem.content || ''),
          ageText: this.buildAgeText(poem),
          loading: false,
          bgImageFileID: poem.bgImageFileID || '',
          displayBgImage: poem.bgImageFileID || poem.imageUrl || '',
          bgImageMaskStyle: this.buildBgImageMaskStyle(poem.bgImageOpacity)
        })
        this.syncBgSubmissionNotice(poem)
        const likedList = app.globalData.likedPoems || []
        this.setData({ liked: likedList.includes(id) })
        if (!options.skipView) this.incrementView(id)
        this.loadComments(id)
        this.loadRecordings(id)
      } else {
        this.setData({ loading: false })
        wx.showToast({ title: '诗歌不存在', icon: 'none' })
      }
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  formatPoemLines(content) {
    const text = String(content || '').replace(/\r\n/g, '\n').trim()
    if (!text) return []

    const spaceLines = text
      .replace(/\n+/g, ' ')
      .split(/\s+/)
      .map(line => line.trim())
      .filter(line => line.length > 0)

    if (spaceLines.length > 1) return spaceLines

    const sentenceLines = text.match(/[^。！？；]+[。！？；]?/g) || []
    const normalizedSentenceLines = sentenceLines
      .map(line => line.trim())
      .filter(line => line.length > 0)

    if (normalizedSentenceLines.length > 1) return normalizedSentenceLines

    const commaLines = text.match(/[^，,]+[，,]?/g) || []
    const normalizedCommaLines = commaLines
      .map(line => line.trim())
      .filter(line => line.length > 0)

    return normalizedCommaLines.length > 1 ? normalizedCommaLines : [text]
  },

  buildAgeText(poem) {
    const age = Number.parseInt(poem && (poem.age || poem['年龄'] || poem.authorAge), 10)
    if (Number.isFinite(age) && age > 0) {
      return `${age}岁创作`
    }
    return ''
  },

  buildBgImageMaskStyle(value) {
    const parsed = Number(value)
    const imageStrength = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 45
    return `opacity: ${(1 - imageStrength / 100).toFixed(2)};`
  },

  syncBgSubmissionNotice(poem) {
    const submission = app.getBgSubmission ? app.getBgSubmission(poem._id) : null
    if (!submission) {
      this.setData({ imageSubmissionNotice: '' })
      return
    }
    const approved = !!(poem.bgImageFileID || poem.imageUrl)
    this.setData({
      imageSubmissionNotice: approved ? '老师已通过背景图，当前正在展示' : '背景图正在等待老师审核'
    })
  },

  incrementView(id) {
    try {
      app.globalData.engagementChangedAt = Date.now()
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'getPoems', data: { action: 'incrementView', poemId: id } })
    } catch(e) {}
  },

  syncEngagementReset() {
    const resetAt = app.globalData.engagementResetAt || 0
    if (!resetAt || this.data.seenEngagementResetAt === resetAt) return
    app.globalData.likedPoems = []
    app.globalData.likedRecordings = []
    wx.setStorageSync('likedPoems', [])
    wx.setStorageSync('likedRecordings', [])
    this.setData({ liked: false, seenEngagementResetAt: resetAt })
  },

  loadComments(poemId) {
    this.setData({ commentsLoading: true })
    const call = wx.cloud ? wx.cloud.callFunction : callLocal
    call({
      name: 'getComments',
      data: { poemId, ownerToken: app.getCommentOwnerToken ? app.getCommentOwnerToken() : '' }
    }).then(res => {
      const remoteComments = (res.result && res.result.data) ? res.result.data : []
      const cachedComments = app.globalData.myComments || wx.getStorageSync('myComments') || []
      const localComments = cachedComments.filter(item => item.poemId === poemId)
      const remoteIds = remoteComments.map(item => item._id)
      const comments = [
        ...localComments.filter(item => !remoteIds.includes(item._id)).map(item => ({ ...item, isMine: true })),
        ...remoteComments.map(item => ({
          ...item,
          isMine: !!item.isMine
        }))
      ]
      this.setData({
        comments,
        commentsLoading: false
      })
    }).catch(() => {
      const cachedComments = app.globalData.myComments || wx.getStorageSync('myComments') || []
      this.setData({
        comments: cachedComments.filter(item => item.poemId === poemId).map(item => ({ ...item, isMine: true })),
        commentsLoading: false
      })
    })
  },

  loadRecordings(poemId) {
    this.setData({ recordingsLoading: true })
    const likedRecordings = app.globalData.likedRecordings || wx.getStorageSync('likedRecordings') || []
    this.fetchRecordings(poemId).then(res => {
      const remoteRecordings = (res.result && res.result.data) ? res.result.data : []
      const cachedRecordings = app.globalData.myRecordings || wx.getStorageSync('myRecordings') || []
      const localRecordings = cachedRecordings.filter(item => item.poemId === poemId)
      const remoteIds = remoteRecordings.map(item => item._id)
      const recordings = [
        ...localRecordings.filter(item => !remoteIds.includes(item._id)).map(item => ({ ...item, isMine: true })),
        ...remoteRecordings
      ]
        .map(item => ({ ...item, liked: likedRecordings.includes(item._id) }))
        .sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.createTime || '').localeCompare(String(a.createTime || '')))

      this.setData({
        recordings,
        recordingsLoading: false
      })
    }).catch(() => {
      const cachedRecordings = app.globalData.myRecordings || wx.getStorageSync('myRecordings') || []
      this.setData({
        recordings: cachedRecordings
          .filter(item => item.poemId === poemId)
          .map(item => ({ ...item, isMine: true, liked: likedRecordings.includes(item._id) })),
        recordingsLoading: false
      })
    })
  },

  fetchRecordings(poemId) {
    if (!wx.cloud) {
      return callLocal({ name: 'getRecordings', data: { poemId } })
    }

    return wx.cloud.callFunction({
      name: 'getRecordings',
      data: { poemId }
    }).catch((err) => {
      console.warn('getRecordings 不可用，尝试 managePoem 兜底:', err)
      return wx.cloud.callFunction({
        name: 'managePoem',
        data: { action: 'listRecordings', poemId }
      })
    })
  },

  getUserNickname() {
    return wx.getStorageSync('userNickname') || app.globalData.userInfo.nickname || '小诗人'
  },

  // ===== 朗读功能 =====
  toggleRecording() {
    if (this.data.isRecording) {
      this.recorderManager.stop()
      this.setData({ isRecording: false })
      wx.showToast({ title: '录音已停止', icon: 'none' })
    } else {
      wx.showModal({
        title: '开始朗读',
        content: '录音最长 60 秒，停止后可以先试听，确认满意后再发布。',
        confirmText: '开始录音',
        success: (res) => {
          if (!res.confirm) return
          this.startRecording()
        }
      })
    }
  },
  startRecording() {
      wx.authorize({
        scope: 'scope.record',
        success: () => {
          this.setData({ isRecording: true, showRecordingsPanel: true })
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
  },
  toggleRecordingsPanel() {
    this.setData({ showRecordingsPanel: !this.data.showRecordingsPanel })
  },

  playPendingRecording() {
    if (!this.data.pendingRecordingPath) return
    if (this.data.playingRecordingId === 'pending' && this.data.audioPlaying) {
      this.audioContext.stop()
      this.setData({ audioPlaying: false, playingRecordingId: '' })
      return
    }
    this.audioContext.stop()
    this.audioContext.src = this.data.pendingRecordingPath
    this.audioContext.play()
    this.setData({ audioPlaying: true, playingRecordingId: 'pending' })
  },

  discardPendingRecording() {
    if (this.data.audioPlaying && this.data.playingRecordingId === 'pending') {
      this.audioContext.stop()
    }
    this.setData({
      pendingRecordingPath: '',
      audioPlaying: false,
      playingRecordingId: ''
    })
    wx.showToast({ title: '已放弃这段录音', icon: 'none' })
  },

  publishPendingRecording() {
    if (!this.data.pendingRecordingPath || this.data.uploadingRecording) return
    if (this.data.audioPlaying && this.data.playingRecordingId === 'pending') {
      this.audioContext.stop()
    }
    this.setData({ uploadingRecording: true, audioPlaying: false, playingRecordingId: '' })
    this.uploadAudio(this.data.pendingRecordingPath)
  },

  uploadAudio(filePath) {
    if (!wx.cloud) {
      wx.showToast({ title: '请开通云开发后上传录音', icon: 'none' })
      this.setData({ uploadingRecording: false })
      return
    }
    wx.showLoading({ title: '上传录音...' })
    const cloudPath = `audio/${this.data.poem._id}_${Date.now()}.mp3`
    wx.cloud.uploadFile({ cloudPath, filePath }).then(res => {
      return this.saveRecordingRecord(res.fileID)
    }).then(res => {
      wx.hideLoading()
      if (res.result && res.result.success) {
        const record = res.result.data
        app.addMyRecording(record)
        this.setData({
          pendingRecordingPath: '',
          uploadingRecording: false,
          recordings: [record, ...this.data.recordings],
          recordingsLoading: false,
          showAllRecordings: true
        })
        wx.showToast({ title: '上传成功', icon: 'success' })
      } else {
        console.warn('录音记录保存失败:', res)
        const message = res.result && res.result.message ? res.result.message : '保存录音失败'
        wx.showToast({ title: message.slice(0, 20), icon: 'none' })
        this.setData({ uploadingRecording: false })
      }
    }).catch((err) => {
      console.error('录音上传失败:', err)
      wx.hideLoading()
      this.setData({ uploadingRecording: false })
      const title = err && err.stage === 'save'
        ? (err.errMsg || err.message || '保存录音失败')
        : (err.errMsg || err.message || '上传文件失败')
      wx.showToast({ title: title.slice(0, 20), icon: 'none' })
    })
  },

  saveRecordingRecord(fileID) {
    const data = {
      poemId: this.data.poem._id,
      fileID,
      nickname: this.getUserNickname()
    }

    return wx.cloud.callFunction({
      name: 'addRecording',
      data
    }).catch((err) => {
      console.warn('addRecording 不可用，尝试 managePoem 兜底:', err)
      return wx.cloud.callFunction({
        name: 'managePoem',
        data: {
          action: 'addRecording',
          ...data
        }
      }).catch((fallbackErr) => {
        fallbackErr.stage = 'save'
        throw fallbackErr
      })
    })
  },

  playRecording(e) {
    const id = e.currentTarget.dataset.id
    const recording = this.data.recordings.find(item => item._id === id)
    if (!recording) return

    if (this.data.playingRecordingId === id && this.data.audioPlaying) {
      this.audioContext.stop()
      this.setData({ audioPlaying: false, playingRecordingId: '' })
      return
    }
    if (!recording.fileID) {
      wx.showToast({ title: '暂无录音文件', icon: 'none' })
      return
    }
    this.audioContext.stop()
    wx.cloud.getTempFileURL({ fileList: [recording.fileID] }).then(res => {
      if (res.fileList && res.fileList[0] && res.fileList[0].tempFileURL) {
        this.audioContext.src = res.fileList[0].tempFileURL
        this.audioContext.play()
        this.setData({ audioPlaying: true, playingRecordingId: id })
      }
    })
  },

  toggleRecordingsView() {
    this.setData({ showAllRecordings: !this.data.showAllRecordings })
  },

  toggleRecordingLike(e) {
    const id = e.currentTarget.dataset.id
    const recordings = this.data.recordings.map(item => ({ ...item }))
    const recording = recordings.find(item => item._id === id)
    if (!recording) return

    const likedRecordings = app.globalData.likedRecordings || []
    const idx = likedRecordings.indexOf(id)
    const nextLiked = idx === -1
    if (nextLiked) {
      likedRecordings.push(id)
      recording.likes = (recording.likes || 0) + 1
    } else {
      likedRecordings.splice(idx, 1)
      recording.likes = Math.max(0, (recording.likes || 0) - 1)
    }
    recording.liked = nextLiked
    recordings.sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.createTime || '').localeCompare(String(a.createTime || '')))
    app.globalData.likedRecordings = likedRecordings
    app.saveLikedRecordings()
    this.setData({ recordings })

    this.callRecordingAction({ action: 'like', recordingId: id, liked: nextLiked }).catch(() => {})
  },

  deleteRecording(e) {
    const id = e.currentTarget.dataset.id
    wx.showModal({
      title: '删除录音',
      content: '确定删除这条朗读录音吗？',
      success: (modalRes) => {
        if (!modalRes.confirm) return
        this.callRecordingAction({ action: 'deleteOwn', recordingId: id }).then(res => {
          if (res.result && res.result.success) {
            app.removeMyRecording(id)
            const likedRecordings = (app.globalData.likedRecordings || []).filter(item => item !== id)
            const wasPlaying = this.data.playingRecordingId === id
            if (wasPlaying) this.audioContext.stop()
            app.globalData.likedRecordings = likedRecordings
            app.saveLikedRecordings()
            this.setData({
              recordings: this.data.recordings.filter(item => item._id !== id),
              playingRecordingId: wasPlaying ? '' : this.data.playingRecordingId,
              audioPlaying: wasPlaying ? false : this.data.audioPlaying
            })
            wx.showToast({ title: '已删除', icon: 'success' })
          } else {
            wx.showToast({ title: '只能删除自己的录音', icon: 'none' })
          }
        }).catch(() => wx.showToast({ title: '删除失败', icon: 'none' }))
      }
    })
  },

  callRecordingAction(data) {
    if (!wx.cloud) {
      return callLocal({ name: 'manageRecording', data })
    }

    return wx.cloud.callFunction({
      name: 'manageRecording',
      data
    }).catch((err) => {
      console.warn('manageRecording 不可用，尝试 managePoem 兜底:', err)
      const actionMap = {
        like: 'likeRecording',
        deleteOwn: 'deleteOwnRecording'
      }
      return wx.cloud.callFunction({
        name: 'managePoem',
        data: {
          ...data,
          action: actionMap[data.action] || data.action
        }
      })
    })
  },

  // ===== 背景图上传（需审核） =====
  uploadBgImage() {
    if (!wx.cloud) {
      wx.showToast({ title: '请开通云开发后使用图片导入', icon: 'none' })
      return
    }
    if (!this.data.poem || this.data.bgUploading) return

    wx.showModal({
      title: '推荐背景图',
      content: '你可以给老师提交一张适合这首诗的背景图，通过后才会展示。',
      confirmText: '选择图片',
      success: (modalRes) => {
        if (!modalRes.confirm) return
        this.chooseAndSubmitBgImage()
      }
    })
  },

  chooseAndSubmitBgImage() {

    wx.chooseImage({
      count: 1,
      sizeType: ['compressed'],
      success: (res) => {
        const filePath = res.tempFilePaths[0]
        this.setData({ bgUploading: true })
        wx.showLoading({ title: '提交审核中...' })
        const cloudPath = `bgimages/pending/${this.data.poem._id}_${Date.now()}.${filePath.split('.').pop()}`
        let uploadedFileID = ''
        wx.cloud.uploadFile({ cloudPath, filePath }).then(uploadRes => {
          uploadedFileID = uploadRes.fileID
          return wx.cloud.callFunction({
            name: 'managePoem',
            data: {
              action: 'submitBgImage',
              poemId: this.data.poem._id,
              fileID: uploadedFileID,
              uploaderName: this.getUserNickname()
            }
          })
        }).then(res => {
          wx.hideLoading()
          if (res.result && res.result.success) {
            if (app.upsertBgSubmission) {
              app.upsertBgSubmission({
                poemId: this.data.poem._id,
                poemTitle: this.data.poem.title,
                fileID: uploadedFileID,
                status: 'pending',
                createTime: new Date().toISOString()
              })
            }
            this.setData({
              bgUploading: false,
              imageSubmissionNotice: '背景图正在等待老师审核'
            })
            wx.showToast({ title: '已提交审核', icon: 'success' })
          } else {
            this.setData({ bgUploading: false })
            const message = res.result && res.result.message ? res.result.message : '提交失败'
            wx.showToast({ title: message.slice(0, 20), icon: 'none' })
          }
        }).catch((err) => {
          console.error('背景图片提交失败:', err)
          this.setData({ bgUploading: false })
          wx.hideLoading()
          const message = err && (err.errMsg || err.message) ? (err.errMsg || err.message) : '上传失败'
          wx.showToast({ title: message.slice(0, 20), icon: 'none' })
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
    app.globalData.engagementChangedAt = Date.now()
    wx.setStorageSync('likedPoems', likedList)
    this.setData({ liked: newLiked, 'poem.likes': newLikes })
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      call({ name: 'likePoem', data: { poemId: poem._id, liked: newLiked } }).catch(() => {})
    } catch(e) {}
  },

  // ===== 评论 =====
  onCommentInput(e) {
    const value = e.detail.value || ''
    this.setData({
      commentText: value,
      canSubmitComment: value.trim().length > 0 && !this.data.submitting
    })
  },
  submitComment() {
    const { commentText, poem } = this.data
    const content = commentText.trim()
    if (!content) { wx.showToast({ title: '请输入评论内容', icon: 'none' }); return }
    if (!poem) return
    this.setData({ submitting: true, canSubmitComment: false })
    try {
      const call = wx.cloud ? wx.cloud.callFunction : callLocal
      const nickname = this.getUserNickname()
      const ownerToken = app.getCommentOwnerToken ? app.getCommentOwnerToken() : ''
      call({ name: 'addComment', data: { poemId: poem._id, content, nickname, ownerToken } }).then(res => {
        if (res.result && res.result.success) {
          const now = new Date()
          const pad = (n) => String(n).padStart(2, '0')
          const createTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`
          const localComment = (res.result && res.result.data) ? res.result.data : {
            _id: `local_${Date.now()}`,
            poemId: poem._id,
            content,
            nickname,
            ownerToken,
            isMine: true,
            status: 'approved',
            createTime,
            updateTime: createTime,
            poemTitle: poem.title
          }
          app.addMyComment(localComment)
          const nextComments = [localComment, ...this.data.comments]
          this.setData({
            submitting: false,
            commentText: '',
            canSubmitComment: false,
            commentNotice: '评论已发布',
            comments: nextComments,
            commentsLoading: false
          })
          wx.showToast({ title: '发布成功', icon: 'success', duration: 2000 })
        } else {
          this.setData({ submitting: false, canSubmitComment: this.data.commentText.trim().length > 0 })
          wx.showToast({ title: '提交失败', icon: 'none' })
        }
      }).catch(() => { this.setData({ submitting: false, canSubmitComment: this.data.commentText.trim().length > 0 }); wx.showToast({ title: '提交失败', icon: 'none' }) })
    } catch(e) { this.setData({ submitting: false, canSubmitComment: this.data.commentText.trim().length > 0 }); wx.showToast({ title: '请开通云开发后使用评论功能', icon: 'none' }) }
  },

  deleteComment(e) {
    const id = e.currentTarget.dataset.id
    const comment = this.data.comments.find(item => item._id === id)
    if (!comment || !comment.isMine) {
      wx.showToast({ title: '只能删除自己的评论', icon: 'none' })
      return
    }
    wx.showModal({
      title: '删除评论',
      content: '确定删除这条评论吗？',
      success: (modalRes) => {
        if (!modalRes.confirm) return
        const call = wx.cloud ? wx.cloud.callFunction : callLocal
        call({ name: 'manageComment', data: { action: 'deleteOwn', commentId: id, ownerToken: app.getCommentOwnerToken ? app.getCommentOwnerToken() : '' } }).then(res => {
          if (res.result && res.result.success) {
            app.removeMyComment(id)
            this.setData({ comments: this.data.comments.filter(item => item._id !== id) })
            wx.showToast({ title: '已删除', icon: 'success' })
          } else {
            app.removeMyComment(id)
            this.setData({
              comments: this.data.comments.filter(item => item._id !== id),
              commentNotice: '这条评论不属于当前账号或设备，已从“我的评论”移除。'
            })
            wx.showToast({ title: '已移出我的评论', icon: 'none' })
            this.loadComments(this.data.poemId)
          }
        }).catch(() => {
          app.removeMyComment(id)
          this.setData({
            comments: this.data.comments.filter(item => item._id !== id),
            commentNotice: '暂时无法确认评论归属，已先从“我的评论”移除。'
          })
          wx.showToast({ title: '已移出我的评论', icon: 'none' })
          this.loadComments(this.data.poemId)
        })
      }
    })
  },

  focusCommentInput() {
    wx.showToast({ title: '在底部输入框写评论', icon: 'none' })
  },

  chooseShareTarget() {
    if (this.data.shareOpenType === 'share') {
      this.setData({ shareOpenType: '' })
      return
    }
    wx.showActionSheet({
      itemList: ['分享给微信好友', '分享到朋友圈'],
      success: (res) => {
        if (res.tapIndex === 0) {
          this.setData({ shareOpenType: 'share' })
          wx.showToast({ title: '请再次点击按钮分享给好友', icon: 'none' })
          return
        }
        this.enableShareMenus()
        wx.showModal({
          title: '分享到朋友圈',
          content: '请点击右上角菜单，选择“分享到朋友圈”。',
          showCancel: false,
          confirmText: '知道了',
          confirmColor: '#2D5016'
        })
      }
    })
  },

  onShareAppMessage() {
    const poem = this.data.poem
    if (!poem) return {}
    return {
      title: `《${poem.title}》- ${poem.author}`,
      path: `/pages/detail/detail?id=${encodeURIComponent(poem._id)}`,
      imageUrl: '/images/poetry-entry.jpg'
    }
  },
  onShareTimeline() {
    const poem = this.data.poem
    if (!poem) return {}
    return {
      title: `《${poem.title}》- ${poem.author}`,
      query: `id=${encodeURIComponent(poem._id)}`,
      imageUrl: '/images/poetry-entry.jpg'
    }
  }
})
