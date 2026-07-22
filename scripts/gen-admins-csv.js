const fs = require('fs');

const header = 'name,password,role,createdAt';
const now = '2026-07-21';
const rows = [
  ['超级管理员', 'god_duola', 'super_admin', now],
  ['普通管理员', '123456', 'admin', now]
];

const csv = '\uFEFF' + header + '\n' + rows.map(r => r.join(',')).join('\n');
fs.writeFileSync(__dirname + '/admins-import.csv', csv, 'utf-8');
console.log('admins-import.csv 生成完成');
