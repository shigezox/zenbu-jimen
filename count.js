// 遊ばれ方を数える（GoatCounter）。GitHub Pages で開いたときだけ動く。
// 送るのは「開いた」「動かし始めた」「遊んでいる10分ごと」だけ。名前・記録・Cookie は送らない。
(() => {
  if (!/\.github\.io$/.test(location.hostname)) return;
  const s = document.createElement('script'); s.async = true; s.src = 'https://gc.zgo.at/count.js';
  s.dataset.goatcounter = 'https://closedloop.goatcounter.com/count'; document.head.appendChild(s);
  const send = (path, title) => { try { window.goatcounter.count({ path, title, event: true }); } catch (_) {} };
  const playing = () => window.play && play.mode === 'play';
  const t = setInterval(() => { if (playing() && window.goatcounter && window.goatcounter.count) { clearInterval(t); send('jimen-start', 'ぜんぶ地面やん：動かし始めた'); } }, 1000);
  let min = 0; setInterval(() => { if (!document.hidden && playing() && ++min % 10 === 0) send('jimen-play-10min', 'ぜんぶ地面やん：遊んだ10分'); }, 60000);
})();
