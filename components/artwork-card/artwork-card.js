Component({
  properties: {
    artwork: { type: Object, value: {} },
    keyword: { type: String, value: '' }
  },
  observers: {
    'artwork, keyword': function () {
      this.syncHighlight()
    }
  },
  lifetimes: {
    attached() {
      this.syncHighlight()
    }
  },
  data: {
    titleSegments: [],
    authorSegments: [],
    descSegments: []
  },
  methods: {
    syncHighlight() {
      const artwork = this.data.artwork || {}
      const keyword = (this.data.keyword || '').trim()
      this.setData({
        titleSegments: this.buildSegments(artwork.title || '', keyword),
        authorSegments: this.buildSegments(artwork.author || '', keyword),
        descSegments: this.buildSegments(artwork.description || artwork.excerpt || '', keyword)
      })
    },
    buildSegments(text, keyword) {
      const source = String(text || '')
      const key = String(keyword || '').trim()
      if (!key) return [{ text: source, highlighted: false }]

      const lowerSource = source.toLowerCase()
      const lowerKey = key.toLowerCase()
      const segments = []
      let start = 0

      while (start < source.length) {
        const idx = lowerSource.indexOf(lowerKey, start)
        if (idx === -1) {
          if (start < source.length) segments.push({ text: source.slice(start), highlighted: false })
          break
        }
        if (idx > start) segments.push({ text: source.slice(start, idx), highlighted: false })
        segments.push({ text: source.slice(idx, idx + key.length), highlighted: true })
        start = idx + key.length
      }

      return segments.length ? segments : [{ text: source, highlighted: false }]
    },
    onTap() {
      wx.navigateTo({
        url: `/pages/artwork-detail/artwork-detail?id=${this.data.artwork._id}`
      })
    }
  }
})
