/**
 * 解析诗歌 txt 文件，生成完整 JSON 并输出导入脚本
 * 运行: node scripts/parse-and-import.js
 * 输出: scripts/poems-full.json + scripts/import-to-cloud.js
 */
const fs = require('fs');
const path = require('path');

// ===== 1. 解析完整版 txt =====
const txtPath = path.join(__dirname, '..', '三岔河镇朵腊河底寄宿制学校_诗歌海滩投稿_完整版.txt');
const raw = fs.readFileSync(txtPath, 'utf-8').replace(/\r\n/g, '\n');

const poems = [];
const blocks = raw.split(/\n【/);

for (let i = 1; i < blocks.length; i++) {
  const block = blocks[i];
  // 提取作者名（到 】为止）
  const authorMatch = block.match(/^(.+?)】/);
  if (!authorMatch) continue;
  let author = authorMatch[1].trim();
  // 清理作者名中可能带的年级信息，如 "陈梓涵（五年级）"
  author = author.replace(/（.*?）/, '').trim();

  // 提取年级
  const gradeMatch = block.match(/年级：(.+)/);
  const grade = gradeMatch ? gradeMatch[1].trim() : '四年级';

  // 提取年龄
  const ageMatch = block.match(/年龄：(\d+)/);
  const age = ageMatch ? parseInt(ageMatch[1]) : 10;

  // 提取标题
  const titleMatch = block.match(/《(.+?)》/);
  const title = titleMatch ? titleMatch[1].trim() : '未命名';

  // 提取正文（---之后的内容）
  const contentMatch = block.match(/-{4,}\n([\s\S]+)/);
  const content = contentMatch ? contentMatch[1].trim() : '';

  if (!content) continue;

  // 根据标题/作者自动分类主题
  const theme = guessTheme(title, content);

  poems.push({ title, author, grade, age, teacher: '邵莹婷', theme, content });
}

console.log(`解析完成: ${poems.length} 首诗歌`);

// ===== 2. 补充 txt 中缺失但有配图的诗歌 =====
const extraPoems = [
  { title: '大人的烦恼', author: '王晓娟', grade: '五年级', age: 10, teacher: '邵莹婷', theme: '生活',
    content: '大人的烦恼\n像一座大山\n压得他们喘不过气\n可是\n他们还是笑着\n把最好的留给我们',
    imageFile: '大人的烦恼-王晓娟.png', recommended: true },
  { title: '拥抱', author: '罗晓风', grade: '四年级', age: 10, teacher: '邵莹婷', theme: '生活',
    content: '妈妈的拥抱\n是世界上最暖的地方\n像冬天的太阳\n像春天的风\n我想把拥抱\n送给每个不开心的人',
    imageFile: '拥抱-罗晓风.png', recommended: true },
];
poems.push(...extraPoems);

// 清除 extraPoems 自带的 imageFile，统一由下面的逻辑分配
for (const p of extraPoems) delete p.imageFile;

// ===== 3. 图片映射（作者名匹配，每作者只取一首代表作） =====
const imageMap = {
  '王晓娟': '大人的烦恼-王晓娟.png',
  '李小军': '风，李小军.png',
  '罗栩崴': '风吹过柳树，罗栩崴杞四婷.png',
  '杨允杰': '海-杨允杰.png',
  '邱孟珊': '那不如去做一棵树-邱孟珊.png',
  '杞晓燕': '太阳-杞晓燕.png',
  '罗瑶': '希望树，罗瑶.png',
  '罗晓风': '拥抱-罗晓风.png',
  '王瑾萱': '圆圆的月亮-王瑾萱.png',
};

// 给每个有图片的作者的代表作标记图片（只标记一首）
const authorMarked = new Set();
for (const poem of poems) {
  if (!authorMarked.has(poem.author) && imageMap[poem.author]) {
    poem.imageFile = imageMap[poem.author];
    authorMarked.add(poem.author);
  }
}

// 给部分诗歌设为推荐（已有 recommended 标记的不覆盖）
const recommendAuthors = ['何娜', '冯梦琪', '杨允杰', '张亚涛', '王瑾萱'];
poems.forEach((p, i) => {
  if (p.recommended) return; // 跳过已有标记的
  if (i < 5 || recommendAuthors.includes(p.author)) {
    p.recommended = true;
  }
});

// ===== 3. 输出 JSON =====
const outPath = path.join(__dirname, 'poems-full.json');
fs.writeFileSync(outPath, JSON.stringify(poems, null, 2), 'utf-8');
console.log(`JSON 已保存: ${outPath}`);

// ===== 4. 生成导入脚本 =====
const importScript = `// ===== 诗歌批量导入脚本 =====
// 使用方法:
// 1. 在微信开发者工具打开云开发控制台
// 2. 创建集合: poems, comments, admins, categories
// 3. 在 admins 集合插入: { password: "你的管理员密码" }
// 4. 在开发者工具控制台粘贴运行此脚本
// 5. 图片需手动在云存储上传后更新 imageUrl 字段

const poems = ${JSON.stringify(poems, null, 2)};

// 图片文件名映射（上传到云存储后的文件ID需要手动替换）
const imageFiles = ${JSON.stringify(imageMap, null, 2)};

async function importAll() {
  let success = 0, fail = 0;
  const batch = [];
  
  for (const poem of poems) {
    batch.push({
      title: poem.title,
      author: poem.author,
      grade: poem.grade,
      age: poem.age,
      teacher: poem.teacher,
      theme: poem.theme,
      content: poem.content,
      imageUrl: '',  // 图片上传后手动填入云文件ID
      likes: 0,
      views: 0,
      recommended: poem.recommended || false,
      status: 'published',
      createTime: new Date().toISOString(),
      updateTime: new Date().toISOString()
    });
    
    // 每20条批量写入
    if (batch.length >= 20) {
      try {
        await db.collection('poems').add({ data: batch.splice(0) });
        success += batch.length;
        console.log('已导入 ' + success + '/' + poems.length);
      } catch(e) {
        fail += batch.length;
        console.error('批量导入失败:', e);
        batch.length = 0;
      }
    }
  }
  
  // 处理剩余
  if (batch.length > 0) {
    try {
      await db.collection('poems').add({ data: batch });
      success += batch.length;
    } catch(e) {
      fail += batch.length;
      console.error('剩余导入失败:', e);
    }
  }
  
  console.log('导入完成! 成功: ' + success + ', 失败: ' + fail);
}

importAll();
`;

const importPath = path.join(__dirname, 'import-to-cloud.js');
fs.writeFileSync(importPath, importScript, 'utf-8');
console.log(`导入脚本已保存: ${importPath}`);

// ===== 5. 打印统计 =====
const gradeStats = {};
const themeStats = {};
poems.forEach(p => {
  gradeStats[p.grade] = (gradeStats[p.grade] || 0) + 1;
  themeStats[p.theme] = (themeStats[p.theme] || 0) + 1;
});

console.log('\n=== 诗歌统计 ===');
console.log('年级分布:', gradeStats);
console.log('主题分布:', themeStats);
console.log('有配图的作者:', Object.keys(imageMap).filter(a => poems.some(p => p.author === a)).join(', '));

// ===== 辅助函数 =====
function guessTheme(title, content) {
  const text = title + content;
  if (/书|阅读|学习|知识|铅笔|书包|考试/.test(text)) return '书与学习';
  if (/诞生|成长|长大|梦想|愿望|自由|坚持|勇气|时间/.test(text)) return '成长';
  if (/风|雨|雪|云|太阳|月亮|星星|花|草|树|海|河|山|蝴蝶|鸟|鱼|虫|自然|四季|春天|夏天|秋天|冬天/.test(text)) return '自然';
  if (/变小|如果|假如|想象|飞翔|飞|梦|神话|幻想|旅行|太空|宇航/.test(text)) return '想象';
  return '生活';
}
