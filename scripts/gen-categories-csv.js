const fs = require('fs');

const header = 'name,createTime';
const now = '2026-07-21';
const themes = ['自然', '想象', '生活', '成长', '书与学习', '其他'];

const csv = '\uFEFF' + header + '\n' + themes.map(t => t + ',' + now).join('\n');
fs.writeFileSync(__dirname + '/categories-import.csv', csv, 'utf-8');
console.log('categories-import.csv 生成完成');
