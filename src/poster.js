// Ready to share as a 9:16 PNG. Uses the same decoded artwork and fonts as the game.
(() => {
  const ink = '#081127', yellow = '#ffe500', white = '#fffef7';
  const type = 'Game, "PingFang SC", "Microsoft YaHei", sans-serif';
  const numbers = 'Digits, "Arial Black", sans-serif';
  // QR version 4, level M, one 33-bit row per string.
  // https://tangyihang-jiayou.github.io/human-hunt/
  const qr = [
    '3xdulq7', '207fayp', '2vhfmu5', '2vq1t99', '2vkc3tp', '20hhjy9',
    '3xbl6yn', 'ang1s', '25nqfp5', '25zlb4e', '30irsne', '2xdnibl',
    '36n0r4o', 'r65hnk', '3do5mtu', '2amwxcg', 'fh7nf6', 'y0olce',
    '1y0uip4', '1zga9b5', '2kfi73v', '3tvu0tm', 'urjzxy', 'm8p2y3',
    '3hwyay8', 'jhrme', '3x8p84a', '208ibyq', '2vr4gzd', '2va0aka',
    '2vgt6k4', '207vav4', '3xhnu69'
  ].map(row => parseInt(row, 36).toString(2).padStart(33, '0'));

  window.makePoster = function ({ score, best, combo, misses, rank, line, hero, title, player }) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const c = canvas.getContext('2d', { alpha: false });
    c.lineJoin = c.lineCap = 'round';
    c.imageSmoothingQuality = 'high';

    function at(x, y, angle, draw) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      draw();
      c.restore();
    }

    function polygon(points, fill, stroke = ink, width = 0) {
      c.beginPath();
      for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      if (width) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke();
      }
    }

    function sparkle(x, y, size, angle = 0, fill = white) {
      at(x, y, angle, () => {
        c.scale(size, size);
        polygon([0,-1, .21,-.22, .86,0, .21,.22, 0,1, -.21,.22, -.86,0, -.21,-.22],
          fill, ink, .12);
      });
    }

    function label(text, x, y, size, color, maxWidth, edge = 0, font = type) {
      c.font = (font === numbers ? '400 ' : '900 ') + size + 'px ' + font;
      const m = c.measureText(text);
      x += (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2 * Math.min(1, maxWidth / m.width);
      y += (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      if (edge) {
        c.lineWidth = edge;
        c.strokeStyle = ink;
        c.strokeText(text, x, y, maxWidth);
      }
      c.fillStyle = color;
      c.fillText(text, x, y, maxWidth);
    }

    function art(image, x, y, width, height, cover = false) {
      const iw = image.naturalWidth || image.width;
      const ih = image.naturalHeight || image.height;
      const ratio = (cover ? Math.max : Math.min)(width / iw, height / ih);
      c.drawImage(image, x - iw * ratio / 2, y - ih * ratio / 2, iw * ratio, ih * ratio);
    }

    // Two-colour screen print, with speed lines converging on the score.
    const glow = c.createRadialGradient(540, 780, 50, 540, 780, 950);
    glow.addColorStop(0, '#40e2ff');
    glow.addColorStop(.65, '#0d66f7');
    glow.addColorStop(1, '#0926bd');
    c.fillStyle = glow;
    c.fillRect(0, 0, 1080, 1920);
    for (let i = 0; i < 28; i++) {
      at(540, 780, i * Math.PI / 14, () => {
        polygon([54,0, 1100,-90, 1100,40], '#1021bc52');
        polygon([250 + i % 5 * 62,0, 1100,40, 1100,60], '#c9fcff9f');
      });
    }
    c.fillStyle = '#00148559';
    c.beginPath();
    for (let y = 0; y < 1450; y += 16) {
      for (let x = y % 32 ? 8 : 0; x < 1080; x += 16) {
        const r = Math.hypot(x - 540, y - 680) / 124;
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    c.fill();

    if (title) art(title, 540, 177, 966, 275);
    else label('还有活人吗？', 540, 176, 160, white, 940, 30);
    sparkle(79, 303, 40, -.22, yellow);
    sparkle(1005, 114, 31, .14);
    sparkle(922, 335, 69, .22, yellow);
    sparkle(980, 394, 28, -.22);

    at(540, 373, -.052, () => {
      polygon([-299,-54, 315,-49, 288,54, -320,49], ink);
      label('我在 30 秒内救出了', 0, 0, 58, white, 530);
    });

    // The score uses the actual ink bounds, including for narrow digits like 1.
    for (const side of [-1,1]) {
      at(540 + side * 420, 653, .06, () => {
        c.scale(side, 1);
        polygon([-67,83, -3,-65, 21,-30, 87,-160, 38,35, 8,4], yellow, ink, 10);
      });
    }
    at(510, 652, -.065, () => {
      c.font = '400 520px ' + numbers;
      const m = c.measureText(score);
      const w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
      const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      const x = m.actualBoundingBoxLeft - w / 2;
      const y = m.actualBoundingBoxAscent - h / 2;
      c.transform(Math.min(614 / w, 1.28), 0, -.08, 338 / h, 0, 0);
      const gold = c.createLinearGradient(0, -h / 2, 0, h / 2);
      gold.addColorStop(0, '#fff773');
      gold.addColorStop(.09, '#fff773');
      gold.addColorStop(.1, '#ffea00');
      gold.addColorStop(.70, yellow);
      gold.addColorStop(.71, '#ffca00');
      gold.addColorStop(1, '#ff9a00');
      for (const [offset, width, color] of [[25,66,white], [0,66,white], [25,48,ink], [0,48,ink]]) {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.strokeText(score, x, y + offset);
      }
      c.fillStyle = gold;
      c.fillText(score, x, y);
    });
    at(score < 10 ? 773 : 838, 804, -.12, () => {
      label('个活人', 0, 9, 96, ink, 290, 35);
      label('个活人', 0, 0, 96, white, 290, 30);
    });
    sparkle(194, 779, 63, -.24);
    sparkle(135, 837, 28, .1);
    sparkle(262, 488, 37, -.05);

    if (hero) art(hero, 540, 1145, 1080, 532, true);
    else if (player) art(player, 540, 1140, 760, 552);

    // Torn ticket, with the player's title stamped across its edge.
    const edge = [-14,1373, 46,1354, 129,1375, 155,1365, 166,1375, 232,1352,
      458,1367, 773,1356, 886,1350, 938,1364, 973,1340, 1011,1346, 1092,1323,
      1092,1935, -14,1935];
    polygon(edge, white, ink, 13);
    at(540, 1360, -.04, () => {
      const half = Math.min(380, Math.max(259, [...rank].length * 45 + 50));
      polygon([-half-6,-76, half+33,-76, half-2,75, -half-35,76], ink, ink, 8);
      label(rank, -3, -4, 90, yellow, half * 2 - 80);
      sparkle(-half - 67, -19, 47, -.19, yellow);
      sparkle(half + 66, -3, 47, .19, yellow);
    });
    label(line, 540, 1503, 54, ink, 951);
    c.lineWidth = 5;
    c.strokeStyle = ink;
    c.setLineDash([15, 14]);
    c.beginPath();
    c.moveTo(67, 1575);
    c.lineTo(1011, 1575);
    c.stroke();
    c.setLineDash([]);

    [['最高连击',combo], ['误点 AI',misses], ['个人最佳',best]].forEach(([key,value],i) => {
      const x = 158 + i * 225;
      label(key, x, 1634, 39, ink, 184);
      label(value, x, 1723, 125, i === 1 ? '#ff6233' : '#1c7aff', 178, 9, numbers);
    });
    at(345, 1837, -.03, () => {
      polygon([-273,-38, 286,-37, 255,40, -291,40], yellow);
      label('扫码试试，你能救几个？', -8, 0, 43, ink, 494);
    });
    c.beginPath();
    c.moveTo(626, 1829);
    c.quadraticCurveTo(690, 1829, 744, 1771);
    c.moveTo(704, 1779);
    c.lineTo(744, 1771);
    c.lineTo(737, 1811);
    c.lineWidth = 11;
    c.stroke();

    c.fillStyle = '#fff';
    c.fillRect(773, 1611, 246, 246);
    c.fillStyle = ink;
    qr.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '1') c.fillRect(797 + x * 6, 1635 + y * 6, 6, 6);
      }
    });
    return canvas;
  };
})();
