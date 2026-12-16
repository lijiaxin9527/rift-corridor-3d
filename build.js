// 构建：复制 js/css/vendor 为带哈希文件，重写 import 与 index 引用，输出 dist/
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = __dirname, dist = path.join(root, 'dist');
// 保留历史带哈希产物：旧版 index.html 被 CDN 缓存时仍能加载旧资源，避免 404 黑屏
['js', 'css', 'vendor'].forEach(d => fs.mkdirSync(path.join(dist, d), { recursive: true }));
try { fs.unlinkSync(path.join(dist, 'index.html')); } catch (e) {}
const hash = buf => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 8);
const read = p => fs.readFileSync(path.join(root, p));
const write = (p, b) => fs.writeFileSync(path.join(dist, p), b);

// 1) vendor: three.core 先，three.module 里替换 core 引用
const coreName = 'three.core.' + hash(read('vendor/three.core.js')) + '.js';
write('vendor/' + coreName, read('vendor/three.core.js'));
let modSrc = read('vendor/three.module.js').toString('utf8');
modSrc = modSrc.replace(/from '\.\/three\.core\.js'/g, "from './" + coreName + "'");
const modName = 'three.module.' + hash(Buffer.from(modSrc)) + '.js';
write('vendor/' + modName, Buffer.from(modSrc));

// 2) game.js 重写 three 引用后哈希
let gameSrc = read('js/game.js').toString('utf8');
gameSrc = gameSrc.replace(/from '\.\.\/vendor\/three\.module\.js'/, "from '../vendor/" + modName + "'");
const gameName = 'game.' + hash(Buffer.from(gameSrc)) + '.js';
write('js/' + gameName, Buffer.from(gameSrc));

// 3) data.js / css 哈希
const dataName = 'data.' + hash(read('js/data.js')) + '.js';
write('js/' + dataName, read('js/data.js'));
const cssName = 'style.' + hash(read('css/style.css')) + '.css';
write('css/' + cssName, read('css/style.css'));

// 4) index
let html = read('index.html').toString('utf8');
html = html.replace('css/style.css', 'css/' + cssName)
  .replace('js/data.js', 'js/' + dataName)
  .replace('js/game.js', 'js/' + gameName);
write('index.html', html);
console.log('built dist/index.html', { coreName, modName, gameName, dataName, cssName });
