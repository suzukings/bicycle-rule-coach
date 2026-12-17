const lampColors = { red: '#ff625e', yellow: '#ffce67', green: '#60e7b7' };

function polygon(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function line(ctx, points, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function rect(ctx, x, y, width, height, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
}

function circle(ctx, x, y, radius, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function building(ctx, x, y, width, height, front, side) {
  rect(ctx, x, y, width, height, front);
  polygon(ctx, [[x + width, y], [x + width + 27, y + 18],
    [x + width + 27, y + height], [x + width, y + height]], side);
  for (let floor = y + 15; floor < y + height - 18; floor += 23) {
    for (let column = x + 10; column < x + width - 12; column += 20) {
      rect(ctx, column, floor, 9, 11, '#dee6e6');
    }
  }
}

function signal(ctx, x, y, color, walking, dedicated) {
  line(ctx, [[x - 21, y + 124], [x - 21, y + 16], [x, y + 16]], '#405765', 6);
  if (!walking) {
    rect(ctx, x, y, 114, 40, '#111e27');
    for (const [i, lamp] of ['green', 'yellow', 'red'].entries()) {
      const cx = x + 20 + i * 37;
      circle(ctx, cx, y + 20, 14, '#273842');
      circle(ctx, cx, y + 20, 10, lamp === color ? lampColors[lamp] : '#394e57');
    }
    return;
  }

  rect(ctx, x, y, 31, 68, '#111e27');
  for (const [i, lamp] of ['red', 'green'].entries()) {
    const cx = x + 15;
    const cy = y + 17 + i * 33;
    const lit = lamp === color ? lampColors[lamp] : '#394e57';
    circle(ctx, cx, cy - 7, 2.5, lit);
    line(ctx, [[cx, cy - 3], [cx, cy + 5]], lit, 3);
    line(ctx, [[cx - 6, cy + 2], [cx, cy - 1], [cx + 6, cy + 1]], lit, 2);
    line(ctx, [[cx - 5, cy + 11], [cx, cy + 4], [cx + 5, cy + 11]], lit, 2);
  }
  if (dedicated) {
    rect(ctx, x - 40, y + 73, 111, 19, '#f6f8f6');
    ctx.fillStyle = '#1b3343';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText('歩行者・自転車専用', x - 35, y + 86);
  }
}

function pedestrian(ctx, x, y) {
  polygon(ctx, [[x - 17, y + 4], [x + 20, y + 4], [x + 29, y + 10], [x - 6, y + 10]], '#0003');
  ctx.lineCap = 'round';
  line(ctx, [[x, y - 30], [x + 1, y - 15], [x + 12, y]],
    '#1b3447', 6);
  line(ctx, [[x, y - 28], [x - 9, y - 14], [x - 16, y - 3]], '#1b3447', 6);
  line(ctx, [[x, y - 55], [x, y - 30]], '#eb9a50', 14);
  line(ctx, [[x - 1, y - 52], [x - 12, y - 41], [x - 16, y - 35]], '#eb9a50', 5);
  line(ctx, [[x + 1, y - 53], [x + 11, y - 48], [x + 18, y - 51]], '#eb9a50', 5);
  circle(ctx, x, y - 67, 8, '#744944');
  ctx.lineCap = 'butt';
}

function truck(ctx, x, y, size, parked = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  polygon(ctx, [[-32, -3], [101, -3], [116, 7], [-25, 9]], '#0003');
  circle(ctx, -15, -4, 11, '#162333');
  circle(ctx, 26, -4, 11, '#162333');
  circle(ctx, 86, -4, 11, '#162333');
  rect(ctx, 3, -85, 95, 71, parked ? '#e6d6aa' : '#d3dfe4');
  polygon(ctx, [[98, -85], [112, -75], [112, -23], [98, -14]], parked ? '#a89770' : '#869faf');
  polygon(ctx, [[-38, -17], [-38, -39], [-27, -58], [3, -58], [3, -17]],
    parked ? '#bfb289' : '#306e75');
  polygon(ctx, [[-33, -40], [-24, -54], [-3, -54], [-3, -40]], '#9bbecc');
  rect(ctx, -38, -26, 7, 6, '#ffe58b');
  rect(ctx, 4, -22, 90, 4, '#91a6ad');
  for (const wheel of [-15, 26, 86]) circle(ctx, wheel, -4, 4.5, '#92a1a7');
  ctx.restore();
}

export function drawScene(canvas, scene, occluded = false) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(canvas.width / 768, 0, 0, canvas.height / 432, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, 255);
  sky.addColorStop(0, '#54778a');
  sky.addColorStop(1, '#bcd3d7');
  rect(ctx, 0, 0, 768, 432, sky);
  building(ctx, -30, 84, 115, 129, '#82a1ad', '#5e8495');
  building(ctx, 92, 126, 85, 110, '#9eafb3', '#748d99');
  building(ctx, 190, 104, 104, 136, '#9cb0b7', '#74929e');
  building(ctx, 472, 125, 104, 112, '#91aab4', '#75939f');
  building(ctx, 586, 79, 100, 170, '#8aa4af', '#688a9a');
  building(ctx, 693, 127, 83, 121, '#9db2b8', '#6b8a97');
  for (const [x, y, radius] of [[63, 208, 30], [110, 215, 22], [653, 214, 29], [729, 225, 25]]) {
    rect(ctx, x - 3, y, 6, 47, '#556971');
    circle(ctx, x, y, radius, '#527c70');
    circle(ctx, x - 8, y - 7, radius * 0.69, '#69968a');
  }
  rect(ctx, 0, 239, 768, 193, '#b5c4c4');
  polygon(ctx, [[286, 222], [451, 222], [482, 248], [768, 252],
    [768, 295], [521, 292], [695, 432], [54, 432],
    [244, 294], [0, 293], [0, 252], [252, 248]], '#465b65');
  line(ctx, [[286, 223], [252, 248], [0, 251]], '#e4e9e6', 3);
  line(ctx, [[451, 223], [482, 248], [768, 251]], '#e4e9e6', 3);
  line(ctx, [[0, 293], [244, 294], [54, 432]], '#d9e4e4', 4);
  line(ctx, [[768, 295], [521, 292], [695, 432]], '#d9e4e4', 4);
  for (let x = 234; x <= 489; x += 36) {
    const skew = (x - 360) * 0.13;
    polygon(ctx, [[x, 309], [x + 18, 309], [x + 20 + skew, 325],
      [x - 1 + skew, 325]], '#eaf1ed');
  }
  polygon(ctx, [[187, 343], [574, 343], [584, 351], [176, 351]], '#eff6ee');
  line(ctx, [[322, 365], [300, 432]], '#dce5e3', 3);
  line(ctx, [[396, 369], [403, 402]], '#e1e9e8', 3);
  line(ctx, [[405, 416], [409, 432]], '#e1e9e8', 4);
  if (scene.kind !== 'pedestrian') {
    signal(ctx, 197, 114, scene.vehicleColor, false, false);
    signal(ctx, 607, 158, scene.pedestrianColor, true, scene.kind === 'shared');
  }

  if (scene.kind === 'pedestrian' && !occluded) pedestrian(ctx, 503, 327);
  if (scene.kind === 'turn' && !occluded) truck(ctx, 335, 306, 1.14);
  if (occluded && scene.kind === 'pedestrian') truck(ctx, 512, 340, 1.03, true);
  if (occluded && scene.kind === 'turn') truck(ctx, 371, 340, 1.48, true);

  const foreground = ctx.createLinearGradient(0, 369, 0, 432);
  foreground.addColorStop(0, '#07162000');
  foreground.addColorStop(1, '#07162069');
  rect(ctx, 0, 369, 768, 63, foreground);
  line(ctx, [[290, 426], [321, 421], [364, 422], [384, 430], [405, 422],
    [447, 421], [478, 426]], '#10232e', 9);
}
