module.exports = {
  init() {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力');
      return;
    }
    wx.cloud.init({
      env: 'duola-poetry-4gi2w', // 朵腊寄小诗歌海滩云环境
      traceUser: true
    });
  },

  // 调用云函数
  async callFunction(name, data = {}) {
    try {
      const res = await wx.cloud.callFunction({ name, data });
      return res.result;
    } catch (err) {
      console.error(`云函数 ${name} 调用失败:`, err);
      wx.showToast({ title: '网络开小差了', icon: 'none' });
      return null;
    }
  },

  // 查询集合
  async query(collection, where = {}, options = {}) {
    try {
      const db = wx.cloud.database();
      const _ = db.command;
      let query = db.collection(collection);
      
      // 处理复杂查询条件
      if (Object.keys(where).length > 0) {
        query = query.where(where);
      }
      
      if (options.orderBy) {
        query = query.orderBy(options.orderBy.field, options.orderBy.direction || 'desc');
      }
      
      if (options.skip) query = query.skip(options.skip);
      if (options.limit) query = query.limit(options.limit);
      
      const res = await query.get();
      return res.data;
    } catch (err) {
      console.error('数据库查询失败:', err);
      return [];
    }
  },

  // 添加文档
  async add(collection, data) {
    try {
      const db = wx.cloud.database();
      const res = await db.collection(collection).add({ data });
      return res._id;
    } catch (err) {
      console.error('添加失败:', err);
      return null;
    }
  },

  // 更新文档
  async update(collection, id, data) {
    try {
      const db = wx.cloud.database();
      return await db.collection(collection).doc(id).update({ data });
    } catch (err) {
      console.error('更新失败:', err);
      return null;
    }
  },

  // 删除文档
  async remove(collection, id) {
    try {
      const db = wx.cloud.database();
      return await db.collection(collection).doc(id).remove();
    } catch (err) {
      console.error('删除失败:', err);
      return null;
    }
  },

  // 上传文件
  async uploadFile(cloudPath, filePath) {
    try {
      const res = await wx.cloud.uploadFile({
        cloudPath,
        filePath
      });
      return res.fileID;
    } catch (err) {
      console.error('上传失败:', err);
      return null;
    }
  },

  // 获取文件临时链接
  async getTempFileURL(fileIDs) {
    try {
      const res = await wx.cloud.getTempFileURL({ fileList: fileIDs });
      return res.fileList;
    } catch (err) {
      return [];
    }
  }
};
