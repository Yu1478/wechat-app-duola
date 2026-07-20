Component({
  properties: {
    poem: { type: Object, value: {} },
    showActions: { type: Boolean, value: true }
  },
  methods: {
    onTap() {
      wx.navigateTo({
        url: `/pages/detail/detail?id=${this.data.poem._id}`
      })
    }
  }
})
