const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const dir = process.argv[2]; const data = JSON.parse(fs.readFileSync(dir + '/map.json'));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + dir + '/page.html');
  const views = [
    { name: 'overview', pos: [-170, 120, 150], look: [0, 0, 0], fov: 55 },
    { name: 'attacker_lane_a', pos: [-104, 6, -50], look: [-20, 4, -58], fov: 70 },
    { name: 'mid', pos: [-60, 6, 4], look: [40, 4, -2], fov: 70 },
    { name: 'site_b', pos: [24, 7, 44], look: [64, 3, 60], fov: 70 },
  ];
  const imgs = await p.evaluate(([d, v]) => window.__render(d, 1280, 720, v), [data, views]);
  imgs.forEach((u, i) => fs.writeFileSync(`${dir}/${views[i].name}.jpg`, Buffer.from(u.split(',')[1], 'base64')));
  console.log('rendered', imgs.length); await b.close();
})();
