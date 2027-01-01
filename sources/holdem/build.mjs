// 使い方: node sources/holdem/build.mjs && node build.mjs
// ルール（worker/holdem/engine.js）と画面を1枚の public/holdem/index.html にまとめる
import { readFileSync, writeFileSync } from 'node:fs';
import { engine } from '../../worker/holdem/engine.js';
import { client } from './client.js';
const rd = f => readFileSync(new URL(f, import.meta.url), 'utf8').trim();
writeFileSync(new URL('../../public/holdem/index.html', import.meta.url), `<!DOCTYPE html>
<html lang="ja"><head><meta charset="utf-8"><title>ホールデム</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#06281d">
<!-- 絵札の出どころ: Byron Knoll "Vector Playing Cards"（パブリックドメイン）
     https://code.google.com/archive/p/vector-playing-cards/  https://github.com/notpeter/Vector-Playing-Cards
     中央の絵だけを切り出し、♦を青、♣を緑に塗り替えた。直すときは sources/holdem/ を編集して組み立て直す -->
<style>
${rd('style.css')}
</style></head><body>
${rd('body.html')}
<script>
${engine.toString()}
${client.toString()}
client(${rd('faces.json')}, engine());
</script>
</body></html>
`);
