// pages/admin/login.js
Page({
  data: {
    password: '',
    loading: false
  },
  onPasswordInput(e) {
    this.setData({ password: e.detail.value })
  },
  onLogin() {
    const password = this.data.password.trim()
    if (!password) {
      wx.showToast({ title: '请输入密码', icon: 'none' })
      return
    }

    this.setData({ loading: true })

    wx.cloud.callFunction({
      name: 'adminVerify',
      data: { password }
    }).then(res => {
      this.setData({ loading: false })
      if (res.result && res.result.success) {
        wx.showToast({ title: '验证成功', icon: 'success' })
        wx.navigateTo({ url: '/pages/admin/admin' })
      } else {
        wx.showToast({ title: '密码错误', icon: 'none' })
      }
    }).catch(err => {
      this.setData({ loading: false })
      wx.showToast({ title: '验证失败', icon: 'none' })
      console.error(err)
    })
  }
})
