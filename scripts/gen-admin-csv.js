const fs = require('fs');
const data = require('./seed-data.js').poemsData;

function esc(v) {
  return '"' + String(v).replace(/"/g, '""') + '"';
}

const header = 'title,author,grade,age,teacher,theme,content,imageUrl,likes,views,recommended,status,createTime';
const now = new Date().toISOString();

const rows = data.map(p => {
  return [
    esc(p.title), esc(p.author), esc(p.grade), p.age,
    esc(p.teacher), esc(p.theme), esc(p.content.replace(/\n/g, ' ')),
    '', 0, 0, p.recommended ? 'true' : 'false', 'published', now
  ].join(',');
});

fs.writeFileSync(__dirname + '/poems-import.csv', '\uFEFF' + header + '\n' + rows.join('\n'), 'utf-8');
console.log('poems-import.csv 生成: ' + rows.length + ' 条');
