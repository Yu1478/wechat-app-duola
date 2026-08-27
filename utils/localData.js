// 本地兜底数据 — 云环境未开通时使用
// 数据来源：三岔河镇朵腊河底寄宿制学校诗歌海滩投稿

const poems = [
  { _id:'1', title:'当我变小了', author:'何娜', grade:'四年级', age:9, teacher:'邵莹婷', theme:'想象', content:'小得像一个爱吃苹果的小虫子\n我就偷偷钻进苹果里\n吃吃又睡睡\n只要爸爸不要记起那个苹果\n一口把我吃下去了', likes:12, views:88, recommended:true, status:'published', imageUrl:'' },
  { _id:'2', title:'我的诗', author:'何娜', grade:'四年级', age:9, teacher:'邵莹婷', theme:'生活', content:'我想把我的诗\n送给可爱的小动物\n让它们把诗传递给\n其他从未听说过诗的动物们\n让它们也感受诗歌的乐趣', likes:8, views:56, recommended:false, status:'published', imageUrl:'' },
  { _id:'3', title:'当我变小了', author:'何莉涓', grade:'五年级', age:10, teacher:'邵莹婷', theme:'想象', content:'小得像一片叶子\n风把我吹到小河边\n我在河边玩耍\n把水洒上天\n变成一阵雨\n再到小草下睡觉', likes:10, views:72, recommended:true, status:'published', imageUrl:'' },
  { _id:'4', title:'冬天的拥抱', author:'何雨佳', grade:'六年级', age:11, teacher:'邵莹婷', theme:'自然', content:'是我被冬风抚摸，亲吻的拥抱\n是我在冰床上睡大觉\n是我的身体发寒让冰块直发抖\n我要把冬天送给夏姑娘\n送给火红的太阳', likes:15, views:95, recommended:true, status:'published', imageUrl:'' },
  { _id:'5', title:'如果', author:'候思宏', grade:'四年级', age:10, teacher:'邵莹婷', theme:'想象', content:'如果不是那天\n鱼儿吐了一个泡泡\n我就不会飞起来\n撞进云朵里\n变成了乌云\n然后消失了', likes:9, views:63, recommended:true, status:'published', imageUrl:'' },
  { _id:'6', title:'我的心', author:'候思宏', grade:'四年级', age:10, teacher:'邵莹婷', theme:'成长', content:'我的心是白色的\n放上一颗足球\n就变成红色了', likes:11, views:78, recommended:false, status:'published', imageUrl:'' },
  { _id:'7', title:'书', author:'冯梦琪', grade:'六年级', age:12, teacher:'邵莹婷', theme:'书与学习', content:'书是嫦娥的广寒宫\n因为书中自有黄金屋\n书是王母娘娘的发簪\n划破一切质疑\n书是后羿的箭靶子\n衡量着射箭的精准度\n书是我一切幻想的来源\n藏着我幻想中的黄金\n让我成为了幻想的大作家', likes:20, views:130, recommended:true, status:'published', imageUrl:'' },
  { _id:'8', title:'悬崖', author:'冯梦琪', grade:'六年级', age:12, teacher:'邵莹婷', theme:'自然', content:'悬崖的拥抱\n是丁香花的拥抱\n花苞里融着世间一切的哀怨\n花朵开放 把愁怨释放出来\n世间没有愁怨\n会更美好\n但如果时间没有障碍\n我们又从何而谈人生呢？', likes:18, views:110, recommended:true, status:'published', imageUrl:'' },
  { _id:'9', title:'星星', author:'刘李娟', grade:'四年级', age:9, teacher:'邵莹婷', theme:'自然', content:'总爱和我比赛眨眼睛\n它瞪我 我瞪它\n谁先眨眼算谁输\n可它每次都输\n是不是因为它\n让着我呀？', likes:14, views:92, recommended:false, status:'published', imageUrl:'' },
  { _id:'10', title:'当我变小了', author:'吴思敏', grade:'四年级', age:10, teacher:'邵莹婷', theme:'想象', content:'小得像一只蚂蚁\n我要去蚂蚁巢里\n找蚂蚁单挑\n再偷偷从家里为蚁后\n搬几粒白糖', likes:7, views:48, recommended:false, status:'published', imageUrl:'' },
  { _id:'11', title:'当我变小了', author:'吴雨航', grade:'四年级', age:10, teacher:'邵莹婷', theme:'想象', content:'小得像一颗巧克力豆\n我会去爬一座蛋糕山\n在山上吃到饱\n等妈妈发现蛋糕少了一角\n我就跳出来吓她一跳', likes:13, views:85, recommended:false, status:'published', imageUrl:'' },
  { _id:'12', title:'风是什么颜色', author:'吴雨航', grade:'四年级', age:10, teacher:'邵莹婷', theme:'自然', content:'风是彩色的\n它没有颜色\n我为它添上\n温暖的颜色', likes:6, views:42, recommended:false, status:'published', imageUrl:'' },
  { _id:'13', title:'我的诞生', author:'孙语婕', grade:'四年级', age:10, teacher:'邵莹婷', theme:'成长', content:'如果不是那天\n苹果上多了一个虫洞\n我就不会从洞里醒来\n变成地球的新客人\n第一次睁眼\n我看见红红的苹果\n那是大自然的味道\n第一次竖起耳朵\n我听见了世界的吵闹\n那是大自然在说话\n第一次呼吸\n我尝到了可爱的甜\n那是苹果在问我\n"我到底甜不甜"', likes:16, views:105, recommended:false, status:'published', imageUrl:'' },
  { _id:'14', title:'书', author:'张亚涛', grade:'五年级', age:11, teacher:'邵莹婷', theme:'书与学习', content:'书是杨树的树根\n因为成长\n要用知识扎根', likes:8, views:55, recommended:true, status:'published', imageUrl:'' },
  { _id:'15', title:'我要去神话故事中旅行', author:'张亚涛', grade:'五年级', age:11, teacher:'邵莹婷', theme:'想象', content:'那里没有太阳\n神笔马良画出太阳\n画多了八个\n于是天上出现九个太阳\n后羿来射日\n想把九个太阳都射下来\n但射空了一箭\n那一箭划破天空\n天破了，女娲来补\n补好了，夸父去追日\n追不到，倒在愚公家门口\n变成一座山\n于是愚公子子孙孙要移山\n这时一只叫精卫的鸟\n把他们搬出来的石头\n全叼去填海', likes:22, views:145, recommended:true, status:'published', imageUrl:'' },
  { _id:'16', title:'海', author:'杨允杰', grade:'六年级', age:12, teacher:'徐千池', theme:'自然', content:'我从小就在农村。\n我不知道海是什么。\n只见过河、溪。\n海只在书上见过。\n我知道海只是大城市里有。\n但我见过他们没见过的海。\n农村独有的海。\n花海、草海、树海、人山人海。\n这些都不是。\n我们的海会变色。\n有绿色和金黄色。\n它就是……\n稻海。', likes:25, views:160, recommended:true, imageUrl:'', status:'published' },
  { _id:'17', title:'树', author:'杨允杰', grade:'六年级', age:12, teacher:'邵莹婷', theme:'自然', content:'我希望我快快长大，\n做一棵高耸入云的树。\n不！\n太高了我会被雷打的！\n那我长宽点吧。\n不！\n人们要把我砍倒！\n唉。\n还是不长了吧。', likes:19, views:120, recommended:true, status:'published', imageUrl:'' },
  { _id:'18', title:'躲雨', author:'杨允杰', grade:'六年级', age:12, teacher:'徐千池', theme:'生活', content:'为什么要躲雨呢？\n它是那么的温柔，\n哗哗声让人平静。\n可不躲雨的话，\n会生病。\n生病后你就感受不到雨了。\n雨，\n我躲你不是因为怕你，\n而是为了更好的感受你。', likes:17, views:115, recommended:true, status:'published', imageUrl:'' },
  { _id:'19', title:'圆圆的月亮', author:'王瑾萱', grade:'五年级', age:11, teacher:'邵莹婷', theme:'自然', content:'树看着月亮\n对月亮说\n今晚的风可真凉爽\n月亮也很圆\n像一个大月饼\n我看着月亮\n对月亮说\n我长大以后是什么样子？\n是高大的\n是漂亮的\n是温柔的\n可能都是\n也可能一个也不是\n但今晚的月亮\n很圆', likes:14, views:98, recommended:true, status:'published', imageUrl:'' },
  { _id:'20', title:'大人的烦恼', author:'王晓娟', grade:'五年级', age:10, teacher:'邵莹婷', theme:'生活', content:'大人的烦恼\n像一座大山\n压得他们喘不过气\n可是\n他们还是笑着\n把最好的留给我们', likes:11, views:75, recommended:true, status:'published', imageUrl:'' },
]

const comments = [
  { _id: 'c1', poemId: '4', content: '我很喜欢这首诗，像真的能摸到冬天。', nickname: '李思雨', status: 'approved', createTime: '2026-07-21 14:20', updateTime: '2026-07-21 14:20' },
  { _id: 'c2', poemId: '7', content: '书的比喻很有意思，想象力很强。', nickname: '周子涵', status: 'approved', createTime: '2026-07-21 15:05', updateTime: '2026-07-21 15:05' },
  { _id: 'c3', poemId: '16', content: '稻海这个想法太妙了，特别有画面感。', nickname: '王雨辰', status: 'approved', createTime: '2026-07-21 16:48', updateTime: '2026-07-21 16:48' }
]

const artworkColumns = [
  { _id: 'col1', name: '家乡的颜色', imageUrl: '', imageFileID: '', artworkCount: 2, status: 'published', createTime: '2026-07-22 09:00' },
  { _id: 'col2', name: '校园和节日', imageUrl: '', imageFileID: '', artworkCount: 3, status: 'published', createTime: '2026-07-22 09:10' }
]

const artworks = [
  { _id: 'a1', columnId: 'col1', columnName: '家乡的颜色', title: '家乡 · 山坡', author: '何娜', theme: '家乡的颜色', keywords: ['家乡', '山坡'], keywordText: '家乡 山坡', description: '家乡、山坡', imageUrl: '', imageFileID: '', likes: 9, views: 46, status: 'published', createTime: '2026-07-22 10:20' },
  { _id: 'a2', columnId: 'col1', columnName: '家乡的颜色', title: '自然 · 春天', author: '杨允杰', theme: '家乡的颜色', keywords: ['自然', '春天'], keywordText: '自然 春天', description: '自然、春天', imageUrl: '', imageFileID: '', likes: 12, views: 63, status: 'published', createTime: '2026-07-23 09:40' },
  { _id: 'a3', columnId: 'col2', columnName: '校园和节日', title: '校园 · 操场', author: '吴雨航', theme: '校园和节日', keywords: ['校园', '操场'], keywordText: '校园 操场', description: '校园、操场', imageUrl: '', imageFileID: '', likes: 7, views: 39, status: 'published', createTime: '2026-07-22 14:35' },
  { _id: 'a4', columnId: 'col2', columnName: '校园和节日', title: '节日 · 火把节', author: '王瑾萱', theme: '校园和节日', keywords: ['节日', '火把节'], keywordText: '节日 火把节', description: '节日、火把节', imageUrl: '', imageFileID: '', likes: 18, views: 82, status: 'published', createTime: '2026-07-23 15:10' },
  { _id: 'a5', columnId: 'col2', columnName: '校园和节日', title: '想象 · 发光的树', author: '冯梦琪', theme: '校园和节日', keywords: ['想象', '树'], keywordText: '想象 树', description: '想象、树', imageUrl: '', imageFileID: '', likes: 14, views: 68, status: 'published', createTime: '2026-07-22 11:05' }
]

const recordings = []

const letters = [
  {
    _id: 'letter-demo-1',
    title: '写给未来的自己',
    author: '朵腊小诗人',
    content: '愿你长大以后，依然记得山风吹过树叶的声音，也记得今天认真写下的每一句话。',
    status: 'approved',
    createTime: '2026-08-01 09:00',
    approvedAt: '2026-08-01 10:00'
  }
]

// 相关性评分
function relevanceScore(text, keyword) {
  if (!text || !keyword) return 0
  const t = text.toLowerCase()
  const k = keyword.toLowerCase()
  if (t === k) return 100
  if (t.includes(k)) return 80 + Math.min(k.length * 5, 20)
  let maxConsecutive = 0, consecutive = 0
  for (let i = 0; i < t.length; i++) {
    if (t[i] === k[consecutive % k.length]) { consecutive++; maxConsecutive = Math.max(maxConsecutive, consecutive) }
    else { consecutive = 0 }
  }
  if (maxConsecutive >= 3) return 60 + Math.min(maxConsecutive * 3, 20)
  if (maxConsecutive >= 2) return 40 + maxConsecutive * 5
  let matchCount = 0
  for (const ch of k) { if (t.includes(ch)) matchCount++ }
  return matchCount * 10
}

function escapeRegex(input) {
  return String(input || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function formatTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

// 模拟云函数调用
function callLocal(name, data) {
  if (typeof name === 'object' && name !== null) {
    data = name.data || {}
    name = name.name
  }
  return new Promise((resolve) => {
    setTimeout(() => {
      if (name === 'getPoems') {
        let result = [...poems]
        if (data.action === 'recommended') result = result.filter(p => p.recommended)
        if (data.action === 'hot') result.sort((a,b) => (b.likes||0) - (a.likes||0))
        if (data.grade) result = result.filter(p => p.grade === data.grade)
        if (data.theme) result = result.filter(p => p.theme === data.theme)
        const kw = String(data.keyword || '').trim()
        if (kw) {
          const regex = new RegExp(escapeRegex(kw), 'i')
          result = result.filter(p =>
            regex.test(p.title) ||
            regex.test(p.author) ||
            regex.test(p.content)
          )
          result = result.map(p => ({ ...p, _score: Math.max(relevanceScore(p.title, kw), relevanceScore(p.author, kw), relevanceScore(p.content, kw)) }))
          result.sort((a,b) => b._score - a._score)
        }
        const page = data.page || 1
        const limit = data.limit || 10
        result = result.slice((page-1)*limit, page*limit)
        resolve({ result: { data: result } })
      } else if (name === 'getArtworks') {
        if (data.action === 'columns') {
          resolve({ result: { data: artworkColumns } })
          return
        }
        if (data.action === 'incrementView' && data.artworkId) {
          const item = artworks.find(p => p._id === data.artworkId)
          if (item) item.views = (item.views || 0) + 1
          resolve({ result: { success: true } })
          return
        }
        if (data.action === 'like' && data.artworkId) {
          const item = artworks.find(p => p._id === data.artworkId)
          if (item) item.likes = Math.max(0, (item.likes || 0) + (data.liked ? 1 : -1))
          resolve({ result: { success: true } })
          return
        }
        let result = artworks.filter(item => (item.status || 'published') === 'published')
        if (data.columnId) result = result.filter(p => p.columnId === data.columnId)
        if (data.theme) result = result.filter(p => p.theme === data.theme)
        const kw = String(data.keyword || '').trim()
        if (kw) {
          const regex = new RegExp(escapeRegex(kw), 'i')
          result = result.filter(p =>
            regex.test(p.title) ||
            regex.test(p.author) ||
            regex.test(p.description) ||
            regex.test(p.keywordText) ||
            (p.keywords || []).some(keywordItem => regex.test(keywordItem))
          )
          result = result.map(p => ({ ...p, _score: Math.max(relevanceScore(p.title, kw), relevanceScore(p.author, kw), relevanceScore(p.description, kw)) }))
          result.sort((a, b) => b._score - a._score)
        } else if (data.action === 'hot') {
          result.sort((a, b) => (b.likes || 0) - (a.likes || 0) || (b.views || 0) - (a.views || 0))
        } else {
          result.sort((a, b) => String(b.createTime || '').localeCompare(String(a.createTime || '')))
        }
        const page = data.page || 1
        const limit = data.limit || 10
        result = result.slice((page - 1) * limit, page * limit)
        resolve({ result: { data: result } })
      } else if (name === 'getPoemDetail') {
        const poem = poems.find(p => p._id === data.poemId)
        resolve({ result: { data: poem || null } })
      } else if (name === 'getArtworkDetail') {
        const artwork = artworks.find(p => p._id === data.artworkId && (p.status || 'published') === 'published')
        resolve({ result: { data: artwork || null } })
      } else if (name === 'getComments') {
        const poemComments = comments
          .filter(c => c.poemId === data.poemId)
          .map(c => ({ ...c, isMine: c.isMine || (!!data.ownerToken && c.ownerToken === data.ownerToken) }))
          .sort((a, b) => String(b.createTime).localeCompare(String(a.createTime)))
        resolve({ result: { data: poemComments } })
      } else if (name === 'addComment') {
        const content = String(data.content || '').trim()
        const poemId = String(data.poemId || '').trim()
        if (!content || !poemId) {
          resolve({ result: { success: false } })
          return
        }
        const record = {
          _id: `c_${Date.now()}`,
          poemId,
          content,
          nickname: String(data.nickname || '小诗人').trim() || '小诗人',
          ownerToken: data.ownerToken || '',
          isMine: true,
          status: 'approved',
          createTime: formatTime(),
          updateTime: formatTime()
        }
        comments.unshift(record)
        resolve({ result: { success: true, data: record } })
      } else if (name === 'manageComment') {
        if (data.action === 'list') {
          const list = comments.filter(c => c.status === 'approved')
          resolve({ result: { comments: list } })
        } else if (data.action === 'delete' && data.commentId) {
          const item = comments.find(c => c._id === data.commentId)
          if (item) comments.splice(comments.indexOf(item), 1)
          resolve({ result: { success: !!item } })
        } else if (data.action === 'deleteOwn' && data.commentId) {
          const item = comments.find(c => c._id === data.commentId && (c.isMine || (data.ownerToken && c.ownerToken === data.ownerToken)))
          if (item) comments.splice(comments.indexOf(item), 1)
          resolve({ result: { success: !!item } })
        } else {
          resolve({ result: { success: false } })
        }
      } else if (name === 'getRecordings') {
        const poemRecordings = recordings
          .filter(r => r.poemId === data.poemId)
          .sort((a, b) => (b.likes || 0) - (a.likes || 0) || String(b.createTime).localeCompare(String(a.createTime)))
        resolve({ result: { data: poemRecordings } })
      } else if (name === 'addRecording') {
        const poemId = String(data.poemId || '').trim()
        const fileID = String(data.fileID || '').trim()
        if (!poemId || !fileID) {
          resolve({ result: { success: false } })
          return
        }
        const record = {
          _id: `r_${Date.now()}`,
          poemId,
          fileID,
          nickname: String(data.nickname || '小诗人').trim() || '小诗人',
          duration: Number(data.duration) || 0,
          likes: 0,
          isMine: true,
          status: 'approved',
          createTime: formatTime(),
          updateTime: formatTime()
        }
        recordings.unshift(record)
        resolve({ result: { success: true, data: record } })
      } else if (name === 'manageRecording') {
        if (data.action === 'like' && data.recordingId) {
          const item = recordings.find(r => r._id === data.recordingId)
          if (item) item.likes = Math.max(0, (item.likes || 0) + (data.liked ? 1 : -1))
          resolve({ result: { success: !!item } })
        } else if (data.action === 'deleteOwn' && data.recordingId) {
          const item = recordings.find(r => r._id === data.recordingId && r.isMine)
          if (item) recordings.splice(recordings.indexOf(item), 1)
          resolve({ result: { success: !!item } })
        } else {
          resolve({ result: { success: false } })
        }
      } else if (name === 'manageLetter') {
        if (data.action === 'listApproved') {
          resolve({ result: { success: true, data: letters.filter(item => item.status === 'approved') } })
        } else if (data.action === 'submit') {
          const title = String(data.title || '').trim()
          const author = String(data.author || '').trim()
          const content = String(data.content || '').trim()
          if (!title || !author || !content) {
            resolve({ result: { success: false, message: '请填写完整再提交' } })
            return
          }
          const record = {
            _id: `letter_${Date.now()}`,
            title, author, content,
            status: 'pending',
            createTime: formatTime(),
            updateTime: formatTime()
          }
          letters.unshift(record)
          resolve({ result: { success: true, data: record } })
        } else if (data.action === 'listPending') {
          resolve({ result: { success: true, data: letters.filter(item => item.status === 'pending') } })
        } else if (data.action === 'review' && data.letterId) {
          const item = letters.find(letter => letter._id === data.letterId)
          if (!item) {
            resolve({ result: { success: false, message: '来信不存在' } })
            return
          }
          item.status = data.decision === 'approve' ? 'approved' : 'rejected'
          item.approvedAt = item.status === 'approved' ? formatTime() : ''
          resolve({ result: { success: true } })
        } else {
          resolve({ result: { success: false, message: '未知来信操作' } })
        }
      } else {
        resolve({ result: { success: true } })
      }
    }, 300)
  })
}

module.exports = { poems, artworkColumns, artworks, comments, recordings, letters, callLocal }
