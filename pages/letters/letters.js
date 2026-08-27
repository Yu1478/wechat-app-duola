const { callLocal } = require('../../utils/localData')

Page({
  data: {
    letters: [],
    loading: true,
    showEditor: false,
    submitting: false,
    form: { title: '', author: '', content: '' }
  },

  onShow() {
    this.loadLetters()
  },

  getCall() {
    return wx.cloud ? wx.cloud.callFunction : callLocal
  },

  loadLetters() {
    this.setData({ loading: true })
    this.getCall()({ name: 'manageLetter', data: { action: 'listApproved' } })
      .then(res => {
        const result = res.result || {}
        this.setData({ letters: result.success === false ? [] : (result.data || []), loading: false })
      })
      .catch(() => {
        this.setData({ letters: [], loading: false })
        wx.showToast({ title: '来信暂时无法加载', icon: 'none' })
      })
  },

  openEditor() {
    this.setData({ showEditor: true, form: { title: '', author: '', content: '' } })
  },

  closeEditor() {
    if (!this.data.submitting) this.setData({ showEditor: false })
  },

  onFormInput(e) {
    const field = e.currentTarget.dataset.field
    this.setData({ [`form.${field}`]: e.detail.value })
  },

  submitLetter() {
    if (this.data.submitting) return
    const form = {
      title: String(this.data.form.title || '').trim(),
      author: String(this.data.form.author || '').trim(),
      content: String(this.data.form.content || '').trim()
    }
    if (!form.title || !form.author || !form.content) {
      wx.showToast({ title: '请填写完整再提交', icon: 'none' })
      return
    }
    if (form.title.length > 40 || form.author.length > 20 || form.content.length > 2000) {
      wx.showToast({ title: '内容超出字数限制', icon: 'none' })
      return
    }
    this.setData({ submitting: true })
    this.getCall()({ name: 'manageLetter', data: { action: 'submit', ...form } })
      .then(res => {
        const result = res.result || {}
        if (!result.success) {
          wx.showToast({ title: result.message || '提交失败', icon: 'none' })
          return
        }
        this.setData({ showEditor: false, form: { title: '', author: '', content: '' } })
        wx.showModal({
          title: '投稿已收到',
          content: '感谢你的来信。管理员审核通过后，它会出现在“远方来信”里。',
          showCancel: false,
          confirmText: '好的',
          confirmColor: '#2D5016'
        })
      })
      .catch(() => wx.showToast({ title: '提交失败，请稍后重试', icon: 'none' }))
      .finally(() => this.setData({ submitting: false }))
  }
})
