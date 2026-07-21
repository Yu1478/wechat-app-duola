const fs = require('fs');
const data = require('./poems-full.json');

function esc(v) {
  return String(v).replace(/"/g, '""');
}

const header = 'title,author,grade,age,teacher,theme,content,imageUrl,likes,views,recommended,status';
const rows = data.map(p => {
  return [
    esc(p.title), esc(p.author), esc(p.grade), p.age,
    esc(p.teacher), esc(p.theme), esc(p.content.replace(/\n/g, ' ')),
    '', 0, 0, p.recommended ? 'true' : 'false', 'published'
  ].join(',');
});

const csv = header + '\n' + rows.join('\n');
fs.writeFileSync(__dirname + '/poems-import.csv', '\uFEFF' + csv, 'utf-8');
console.log('CSV 生成: ' + rows.length + ' 行');
