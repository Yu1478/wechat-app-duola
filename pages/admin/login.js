// pages/admin/login.js
Page({
  data: {
    username: '',
    password: '',
    passwordFocus: false,
    loading: false
  },
  onUsernameInput(e) {
    this.setData({ username: e.detail.value })
  },
  onPasswordInput(e) {
    this.setData({ password: e.detail.value })
  },
  focusPassword() {
    if (!this.data.passwordFocus) {
      this.setData({ passwordFocus: true })
    }
  },
  onPasswordFocus() {
    this.setData({ passwordFocus: true })
  },
  onPasswordBlur() {
    this.setData({ passwordFocus: false })
  },
  onLogin() {
    const username = this.data.username.trim()
    const password = String(this.data.password || '')
    if (!username || !password) {
      wx.showToast({ title: '请输入账号和密码', icon: 'none' })
      return
    }

    this.setData({ loading: true })

    wx.cloud.callFunction({
      name: 'adminVerify',
      data: { username, password }
    }).then(res => {
      this.setData({ loading: false })
      if (res.result && res.result.success) {
        wx.setStorageSync('adminToken', res.result.token)
        wx.setStorageSync('adminId', res.result.adminId)
        wx.setStorageSync('adminUsername', res.result.username)
        wx.setStorageSync('adminRole', res.result.role)
        wx.setStorageSync('adminName', res.result.name)
        wx.setStorageSync('adminPermissions', res.result.permissions || {})
        wx.showToast({ title: '验证成功', icon: 'success' })
        wx.navigateTo({ url: '/pages/admin/admin' })
      } else {
        wx.showToast({ title: (res.result && res.result.message) || '账号或密码错误', icon: 'none' })
      }
    }).catch(err => {
      this.setData({ loading: false })
      wx.showToast({ title: '验证失败', icon: 'none' })
      console.error(err)
    })
  }
})
