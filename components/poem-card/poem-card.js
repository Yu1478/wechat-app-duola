Component({
  properties: {
    poem: { type: Object, value: {} },
    keyword: { type: String, value: '' },
    showActions: { type: Boolean, value: true }
  },
  observers: {
    'poem, keyword': function () {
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
    excerptSegments: [],
    ageText: ''
  },
  methods: {
    syncHighlight() {
      const poem = this.data.poem || {}
      const keyword = (this.data.keyword || '').trim()
      this.setData({
        titleSegments: this.buildSegments(poem.title || '', keyword),
        authorSegments: this.buildSegments(poem.author || '', keyword),
        excerptSegments: this.buildSegments(poem.excerpt || '', keyword),
        ageText: this.buildAgeText(poem)
      })
    },
    buildAgeText(poem) {
      const rawAge = poem.age || poem['年龄'] || poem.authorAge
      const age = Number.parseInt(rawAge, 10)
      if (Number.isFinite(age) && age > 0) {
        return `${age}岁创作`
      }
      return ''
    },
    buildSegments(text, keyword) {
      const source = String(text || '')
      const key = String(keyword || '').trim()
      if (!key) {
        return [{ text: source, highlighted: false }]
      }

      const lowerSource = source.toLowerCase()
      const lowerKey = key.toLowerCase()
      const segments = []
      let start = 0

      while (start < source.length) {
        const idx = lowerSource.indexOf(lowerKey, start)
        if (idx === -1) {
          if (start < source.length) {
            segments.push({ text: source.slice(start), highlighted: false })
          }
          break
        }
        if (idx > start) {
          segments.push({ text: source.slice(start, idx), highlighted: false })
        }
        segments.push({ text: source.slice(idx, idx + key.length), highlighted: true })
        start = idx + key.length
      }

      return segments.length ? segments : [{ text: source, highlighted: false }]
    },
    onTap() {
      wx.navigateTo({
        url: `/pages/detail/detail?id=${this.data.poem._id}`
      })
    }
  }
})
