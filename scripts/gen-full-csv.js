const fs = require('fs');
const data = require('./poems-full.json');

function esc(v) {
  return '"' + String(v).replace(/"/g, '""') + '"';
}

const header = 'title,author,grade,age,teacher,theme,content,imageUrl,likes,views,recommended,status';
const now = new Date().toISOString();

const rows = data.map(p => {
  return [
    esc(p.title), esc(p.author), esc(p.grade), p.age || 0,
    esc(p.teacher || ''), esc(p.theme), esc((p.content || '').replace(/\n/g, ' ')),
    p.imageFile ? esc(p.imageFile) : '',
    0, 0, p.recommended ? 'true' : 'false', 'published'
  ].join(',');
});

fs.writeFileSync(__dirname + '/poems-full.csv', '\uFEFF' + header + '\n' + rows.join('\n'), 'utf-8');
console.log('poems-full.csv 生成: ' + rows.length + ' 条');
