import { HEIGHT, SIGNAL, SIGNAL_PATTERN, WIDTH } from './config.js';
import { HOTSPOTS } from './world.js';

const TAU = Math.PI * 2;

export function createRenderer(canvas, itemIcons) {
  const ctx = canvas.getContext('2d');
  const room = document.createElement('canvas');
  room.width = WIDTH;
  room.height = HEIGHT;
  paintRoom(room.getContext('2d'));

  for (const [id, element] of Object.entries(itemIcons)) {
    const icon = document.createElement('canvas');
    icon.width = 144;
    icon.height = 88;
    const pen = icon.getContext('2d');
    pen.scale(2, 2);
    if (id === 'key') paintKey(pen);
    else paintFlask(pen);
    element.style.backgroundImage = `url(${icon.toDataURL()})`;
  }

  return function render(state, time, active) {
    ctx.drawImage(room, 0, 0);
    paintWindow(ctx, time);
    paintTelescope(ctx);
    paintDesk(ctx, state);
    paintChest(ctx, state.chestOpen);
    paintMara(ctx);
    if (state.lamp === 'lit') paintLamplight(ctx, time);
    if (!state.ended) paintTomas(ctx, time, state.met);
    paintLamp(ctx, state, time);
    shadeEdges(ctx);
    paintHotspots(ctx, time, active, state);
  };
}

function gradient(ctx, x, y, x2, y2, colors) {
  const fill = ctx.createLinearGradient(x, y, x2, y2);
  colors.forEach(([stop, color]) => fill.addColorStop(stop, color));
  return fill;
}

function glow(ctx, x, y, radius, colors) {
  const fill = ctx.createRadialGradient(x, y, 0, x, y, radius);
  colors.forEach(([stop, color]) => fill.addColorStop(stop, color));
  return fill;
}

function ellipse(ctx, x, y, rx, ry, color, angle = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx, color, width, paint) {
  ctx.save();
  ctx.beginPath();
  paint(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function shape(ctx, color, paint, edge, width = 1) {
  ctx.beginPath();
  paint(ctx);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

function polygon(ctx, points, color, edge, width) {
  shape(ctx, color, pen => {
    pen.moveTo(...points[0]);
    for (const point of points.slice(1)) pen.lineTo(...point);
  }, edge, width);
}

function noise(index) {
  const value = Math.sin(index * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function paintRoom(ctx) {
  ctx.fillStyle = gradient(ctx, 0, 0, WIDTH, 300, [
    [0, '#171d21'], [.17, '#364142'], [.4, '#566463'], [.68, '#494b44'], [1, '#242426'],
  ]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Every course bends around the tower, higher at the edges.
  for (let row = -1; row < 9; row++) {
    const y = 18 + row * 54;
    const bow = x => -42 * ((x - 600) / 615) ** 2;
    let col = 0;
    for (let x = -150 + (row % 2) * 75; x < WIDTH + 15;) {
      const seed = row * 19 + col++;
      const w = 106 + noise(seed) * 79;
      const off = (noise(seed + 23) - .5) * 7;
      const top = y + bow(x) + off;
      const topRight = y + bow(x + w) + off;
      const stone = gradient(ctx, x, top, x + w * .24, top + 54, [
        [0, `rgba(178,175,146,${.05 + noise(seed + 2) * .13})`],
        [.46, `rgba(132,143,134,${.025 + noise(seed + 5) * .09})`],
        [1, 'rgba(13,22,25,.18)'],
      ]);
      polygon(ctx, [[x,top+4],[x+w*.33,y+bow(x+w*.33)+off+2],[x+w-4,topRight+3],
        [x+w-3,topRight+50],[x+w*.58,y+bow(x+w*.58)+off+53],[x+3,top+49]], stone, '#222a2a78', 1.5);
      stroke(ctx, '#a9b1a525', 1, pen => {
        pen.moveTo(x+7, top+5);
        pen.quadraticCurveTo(x+w*.55, y+bow(x+w*.55)+off+5, x+w-10, topRight+5);
      });
      x += w;
    }
  }

  for (let i = 0; i < 6800; i++) {
    const x = noise(i * 4) * WIDTH;
    const y = noise(i * 4 + 1) * 484;
    const len = noise(i * 4 + 2);
    ctx.fillStyle = i % 3 ? 'rgba(11,19,19,.10)' : 'rgba(208,212,186,.10)';
    ctx.fillRect(x, y, 1 + 10 * len ** 4, .45 + len * 1.5);
  }

  ctx.fillStyle = glow(ctx, 445, 270, 340, [[0,'#9bb4b03d'],[1,'#9bb4b000']]);
  ctx.fillRect(0, 0, WIDTH, 490);
  shape(ctx, '#252523', pen => {
    pen.moveTo(0, 422);
    pen.bezierCurveTo(296, 463, 846, 476, 1200, 421);
    pen.lineTo(1200, HEIGHT);
    pen.lineTo(0, HEIGHT);
  });
  stroke(ctx, '#696254', 3, pen => {
    pen.moveTo(0, 422);
    pen.bezierCurveTo(296, 463, 846, 476, 1200, 421);
  });

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 430);
  ctx.bezierCurveTo(296, 469, 846, 483, 1200, 428);
  ctx.lineTo(1200, HEIGHT);
  ctx.lineTo(0, HEIGHT);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, 0, 438, 0, 648, [[0,'#33322d'],[.35,'#514036'],[1,'#302927']]);
  ctx.fillRect(0, 421, WIDTH, 228);

  for (let i = -2; i < 13; i++) {
    const near = i * 157 - 180;
    const far = 609 + (near - 609) * .54;
    const board = gradient(ctx, near, 648, far+66, 433, [
      [0,`rgba(134,88,56,${.07 + noise(i) * .17})`], [.52,'#8c654333'],[1,'#0d181b4d'],
    ]);
    polygon(ctx, [[far,428],[far+82,428],[near+154,648],[near,648]], board);
    stroke(ctx, '#141918', 2.3, pen => { pen.moveTo(far, 427); pen.lineTo(near, 649); });
    stroke(ctx, '#b9875d39', 1, pen => { pen.moveTo(far+3, 427); pen.lineTo(near+4, 649); });
    for (let j = 0; j < 25; j++) {
      const seed = i * 27 + j;
      const depth = noise(seed + 5);
      const end = Math.min(1, depth + .05 + noise(seed + 81) * .35);
      const drift = noise(seed) * 81;
      stroke(ctx, j % 3 ? '#241a1a45' : '#e5a77024', .6 + noise(seed + 20), pen => {
        pen.moveTo(far + (near - far) * depth + drift * (1 + depth * .8), 428 + depth * 220);
        pen.lineTo(far + (near - far) * end + drift * (1 + end * .8), 428 + end * 220);
      });
    }
  }
  ctx.restore();

  paintDoor(ctx);
  paintChart(ctx);
  paintShelf(ctx);
  ellipse(ctx, 450, 514, 250, 57, glow(ctx, 450, 514, 254, [[0,'#9baaaa20'],[1,'#9baaaa00']]), -.035);
}

function paintDoor(ctx) {
  const arch = pen => {
    pen.moveTo(20, 435);
    pen.lineTo(20, 187);
    pen.bezierCurveTo(20, 66, 164, 75, 166, 196);
    pen.lineTo(166, 451);
  };
  shape(ctx, gradient(ctx, 20, 0, 171, 0, [[0,'#202426'],[.53,'#393331'],[1,'#161d20']]), arch, '#10191c', 17);
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const x = 24 + i * 25;
    stroke(ctx, '#161b1e', 3, pen => { pen.moveTo(x, 85); pen.lineTo(x - 2, 450); });
    stroke(ctx, '#7664544e', 1, pen => { pen.moveTo(x+4, 85); pen.lineTo(x+2, 450); });
  }
  for (const y of [206, 373]) {
    polygon(ctx, [[13,y],[169,y+4],[171,y+18],[13,y+12]], '#131a1d', '#68625777');
    for (const x of [35,72,110,146]) ellipse(ctx, x, y+7, 2.2, 2.2, '#70695b');
  }
  ellipse(ctx, 137, 316, 10, 14, '#151b1d');
  stroke(ctx, '#80715a', 3, pen => pen.ellipse(137, 320, 7, 10, 0, 0, TAU));
  ctx.restore();

  stroke(ctx, '#675748', 5, pen => {
    pen.moveTo(14, 421); pen.lineTo(14, 188);
    pen.bezierCurveTo(17, 62, 171, 68, 173, 197); pen.lineTo(173, 442);
  });
}

function paintChart(ctx) {
  ctx.save();
  ctx.translate(174, 128);
  ctx.rotate(-.105);
  ctx.fillStyle = '#131d1f85';
  ctx.fillRect(6, 8, 114, 146);
  ctx.fillStyle = gradient(ctx, 0, 0, 113, 143, [[0,'#a19073'],[.42,'#7f795e'],[1,'#4c4b3f']]);
  ctx.fillRect(0, 0, 114, 146);
  ctx.strokeStyle = '#322f2a86';
  ctx.strokeRect(7, 7, 100, 132);
  for (let x = 17; x < 110; x += 16) stroke(ctx, '#364b4748', .7, pen => { pen.moveTo(x, 8); pen.lineTo(x, 138); });
  for (let y = 17; y < 140; y += 16) stroke(ctx, '#364b4748', .7, pen => { pen.moveTo(8, y); pen.lineTo(106, y); });
  shape(ctx, '#454f45', pen => {
    pen.moveTo(8, 32); pen.lineTo(34, 37); pen.lineTo(47, 49); pen.lineTo(38, 55);
    pen.lineTo(52, 64); pen.lineTo(65, 64); pen.lineTo(47, 80); pen.lineTo(36, 83);
    pen.lineTo(54, 99); pen.lineTo(44, 112); pen.lineTo(25, 107); pen.lineTo(17, 128); pen.lineTo(8, 127);
  }, '#394339');
  polygon(ctx, [[71,75],[82,66],[83,74],[91,78],[84,83]], '#454f45');
  ellipse(ctx, 84, 33, 11, 11, '#c6b28b55');
  polygon(ctx, [[84,20],[86,31],[96,33],[86,35],[84,47],[82,35],[72,33],[82,31]], '#38423a');
  ellipse(ctx, 54, 5, 3, 3, '#4c3829');
  ctx.restore();
}

function paintShelf(ctx) {
  polygon(ctx, [[1020,217],[1187,198],[1195,212],[1024,236]], '#211f20', '#5b5146');
  polygon(ctx, [[1020,215],[1186,196],[1197,201],[1029,225]], '#625347');
  for (let i = 0; i < 7; i++) {
    const x = 1054 + i * 12;
    const y = 184 - noise(i) * 25 - i * 1.2;
    polygon(ctx, [[x,y],[x+10,y-1],[x+12,214-i*1.55],[x+3,216-i*1.55]], ['#63584d','#454b45','#6c5548'][i % 3], '#231f20');
    stroke(ctx, '#ad927051', 1, pen => { pen.moveTo(x+3,y+8); pen.lineTo(x+8,y+7); });
  }
  stroke(ctx, '#282527', 3, pen => pen.ellipse(1159, 319, 24, 50, -.24, 0, TAU));
  for (let i = 0; i < 4; i++) {
    stroke(ctx, ['#82705a','#66584b','#93816a','#51463d'][i], 2.4, pen => {
      pen.ellipse(1159+i*2, 317+i*1.3, 18+i*3, 45+i*2, -.24, 0, TAU);
    });
  }
}

function paintWindow(ctx, time) {
  const x = 422;
  const y = 231;
  ellipse(ctx, x+5, y+8, 146, 148, '#172322a1');
  ellipse(ctx, x, y, 139, 141, gradient(ctx, x-85,y-105,x+96,y+128,[[0,'#a3a692'],[.17,'#5a635a'],[.7,'#313b39'],[1,'#808071']]));
  ellipse(ctx, x, y, 122, 124, '#1b2b30');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 115, 0, TAU);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, x, 117, x, 310, [[0,'#253742'],[.49,'#637a83'],[.79,'#abb5af'],[1,'#526979']]);
  ctx.fillRect(300, 112, 245, 236);

  for (let i = 0; i < 39; i++) {
    const sy = 133 + 109 * noise(i+2);
    const sx = 290 + 260 * noise(i+33);
    ellipse(ctx, sx, sy, 24 + noise(i) * 68, 1.5 + noise(i+20) * 8, i % 2 ? '#293d4a38' : '#d4c9a82a', -.045);
  }
  polygon(ctx, [[302,248],[323,245],[334,245],[346,242],[358,246],[374,247],[387,250],[302,257]], '#344850');
  ctx.fillStyle = gradient(ctx, x, 249, x, 346, [[0,'#606f77'],[.38,'#3d555f'],[1,'#1b3c4a']]);
  ctx.fillRect(300, 250, 245, 100);

  for (let i = 0; i < 108; i++) {
    const sy = 251 + noise(i * 13) * 105;
    const sx = 303 + (noise(i * 11) * 240 + time * (2 + noise(i) * 7)) % 240;
    const len = 2 + noise(i * 2) * (sy-245) * .65;
    stroke(ctx, i % 5 ? '#ccd4cf39' : '#e6ded376', .5 + (sy-251) / 80, pen => {
      pen.moveTo(sx, sy); pen.quadraticCurveTo(sx + len*.45, sy-2, sx+len, sy-1);
    });
  }

  const ship = 485;
  ctx.save();
  ctx.translate(ship, 263 + Math.sin(time * 1.1));
  polygon(ctx, [[-16,0],[14,-1],[10,4],[-10,5]], '#182c34');
  polygon(ctx, [[-7,-2],[-4,-7],[6,-7],[7,-2]], '#21333a');
  stroke(ctx, '#263b44', 1.3, pen => { pen.moveTo(1, 0); pen.lineTo(1, -17); pen.lineTo(5, -15); });
  const beat = (time / .27) % 27;
  if (SIGNAL_PATTERN.some(([start, end]) => beat >= start && beat < end)) {
    ellipse(ctx, 2, -14, 22, 22, glow(ctx, 2, -14, 22, [[0,'#ffe49e'],[.18,'#ffdd8790'],[1,'#ffdd8700']]));
    ellipse(ctx, 2, -14, 2.3, 2.3, '#fff1bb');
  }
  ctx.restore();

  for (let i = 0; i < 74; i++) {
    const px = 301 + ((noise(i * 7) * 265 + time * (13 + noise(i * 2) * 46)) % 265);
    const py = 114 + ((noise(i * 3) * 263 + time * (71 + noise(i * 7) * 75)) % 263);
    const len = 7 + noise(i * 5) * 27;
    stroke(ctx, i % 4 ? '#d6e7e338' : '#deede780', .65 + noise(i) * .85, pen => {
      pen.moveTo(px, py); pen.lineTo(px+len*.31, py+len);
    });
  }

  polygon(ctx, [[330,108],[357,108],[441,351],[418,351]], '#bfd4d01a');
  polygon(ctx, [[361,111],[367,111],[457,352],[453,352]], '#bfd4d019');
  stroke(ctx, '#283e43ae', 5, pen => { pen.moveTo(420,117); pen.lineTo(425,347); });
  stroke(ctx, '#b8cbc275', 1, pen => { pen.moveTo(417, 118); pen.lineTo(422, 346); });
  stroke(ctx, '#273b40a8', 5, pen => { pen.moveTo(307,229); pen.lineTo(537,224); });
  stroke(ctx, '#b8cbc25f', 1, pen => { pen.moveTo(307,226); pen.lineTo(537,221); });
  ctx.restore();

  stroke(ctx, '#a3a08a91', 1.7, pen => pen.arc(x,y,132,3.12,5.72));
  stroke(ctx, '#afbaaa87', 2, pen => pen.arc(x,y,116,.26,2.71));
  for (let i = 0; i < 16; i++) {
    const a = i * TAU / 16;
    const rx = x + 130 * Math.cos(a);
    const ry = y + 130 * Math.sin(a);
    ellipse(ctx, rx, ry, 3.1, 3.1, '#232e2c');
    ellipse(ctx, rx-.7, ry-.8, 1.7, 1.4, '#aaa28a9e');
  }
  shape(ctx, gradient(ctx, 0, 355, 0, 377, [[0,'#77796b'],[.3,'#535f58'],[1,'#253332']]), pen => {
    pen.moveTo(315, 352); pen.quadraticCurveTo(418, 374, 525, 352);
    pen.lineTo(540, 364); pen.quadraticCurveTo(430, 398, 305, 366);
  }, '#1f2b2c');
}

function paintTelescope(ctx) {
  ellipse(ctx, 593, 461, 62, 9, '#181b1b82');
  for (const [x, y] of [[553,451],[632,452],[576,471]]) {
    stroke(ctx, '#282723', 10, pen => { pen.moveTo(594, 362); pen.lineTo(x, y); });
    stroke(ctx, '#977754', 3, pen => { pen.moveTo(592, 370); pen.lineTo(x - 2, y-3); });
    ellipse(ctx, x, y, 5, 3, '#a28a61');
  }
  ellipse(ctx, 594, 368, 14, 9, '#312923');
  ellipse(ctx, 594, 366, 7, 6, '#a17d50');
  ctx.save();
  ctx.translate(613, 335);
  ctx.rotate(-.39);
  const barrel = gradient(ctx, 0, -19, 0, 20, [[0,'#cdb07d'],[.18,'#8e6845'],[.42,'#b7935d'],[.68,'#6d4c32'],[1,'#2d2924']]);
  polygon(ctx, [[-62,-10],[-38,-10],[-33,-15],[53,-17],[68,-20],[77,-20],[77,20],[65,20],[53,17],[-33,15],[-39,10],[-62,10]], barrel, '#302a24', 2);
  for (const [x, y, w, h] of [[-71,-9,11,18],[-47,-12,8,24],[39,-18,7,36],[61,-21,10,42]]) {
    ctx.fillStyle = barrel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d5b5848c';
    ctx.strokeRect(x+.5,y+.5,w-1,h-1);
  }
  stroke(ctx, '#efcb8d93', 2, pen => { pen.moveTo(-34,-9); pen.lineTo(58,-12); });
  ellipse(ctx, 78, 0, 7, 20, '#ad885c');
  ellipse(ctx, 79, 0, 4.5, 15.5, gradient(ctx, 78,-17,81,18,[[0,'#6b9c9d'],[.38,'#294f5e'],[1,'#142a38']]));
  stroke(ctx, '#b4d3c9ad', 1, pen => pen.ellipse(79,-4,2.5,7,0,3.3,5.35));
  ctx.restore();
}

function paintDesk(ctx, state) {
  ellipse(ctx, 964, 555, 155, 29, '#191a1a8c');
  const wood = gradient(ctx, 835, 444, 1051, 556, [[0,'#604336'],[.35,'#493127'],[.75,'#362926'],[1,'#211f21']]);
  for (const [x, y] of [[1062,405],[1009,478],[839,485]]) {
    polygon(ctx, [[x,y],[x+22,y],[x+17,y+82],[x+8,y+87]], wood, '#211e20', 2);
    stroke(ctx, '#98694c73', 2, pen => { pen.moveTo(x+3,y+14); pen.lineTo(x+11,y+74); });
  }
  polygon(ctx, [[831,443],[1039,446],[1098,414],[1084,463],[1035,504],[840,500]], wood, '#292222', 2);
  polygon(ctx, [[813,438],[889,403],[1096,404],[1048,448]], gradient(ctx, 940,405,940,449,[[0,'#745443'],[.65,'#956c4d'],[1,'#644735']]), '#382c28', 2);
  polygon(ctx, [[813,438],[1048,445],[1096,404],[1095,415],[1047,456],[817,450]], '#52392e', '#302629', 1.8);
  stroke(ctx, '#c3935f80', 2, pen => { pen.moveTo(818,438); pen.lineTo(1047,445); pen.lineTo(1091,405); });
  for (let i = 0; i < 16; i++) {
    const x = 848 + noise(i+65) * 171;
    const y = 427 + noise(i+11) * 14;
    stroke(ctx, i % 2 ? '#b2855e49' : '#3f2e276e', 1, pen => {
      pen.moveTo(x,y); pen.quadraticCurveTo(x+11,y-2,x+24,y-1);
    });
  }

  const open = state.inventory.oil;
  if (open) polygon(ctx, [[855,460],[1023,461],[1016,483],[852,482]], '#241e20', '#795643');
  const dy = open ? 8 : 0;
  polygon(ctx, [[849,459+dy],[1022,461+dy],[1018,490+dy],[850,490+dy]], open ? '#704b34' : '#654634', '#2d2422', 2);
  stroke(ctx, '#ae7f535c', 1.8, pen => { pen.moveTo(856,464+dy); pen.lineTo(1014,466+dy); });
  ellipse(ctx, 935, 474+dy, 15, 5, '#2d2925');
  stroke(ctx, '#b58d59', 2.5, pen => {
    pen.moveTo(923,474+dy); pen.quadraticCurveTo(934,486+dy,947,474+dy);
  });
  ellipse(ctx, 923,474+dy,2.5,2.5,'#cfaa71');
  ellipse(ctx, 947,474+dy,2.5,2.5,'#cfaa71');

  polygon(ctx, [[858,426],[888,411],[935,416],[906,435],[882,436]], '#aaa082', '#564a39');
  polygon(ctx, [[862,425],[891,408],[934,415],[903,432]], '#c4b795');
  for (let i = 0; i < 5; i++) {
    stroke(ctx, '#625e4c70', 1, pen => { pen.moveTo(878+i*4,422+i*1.15); pen.lineTo(901+i*4,411+i*1.15); });
  }
  stroke(ctx, '#2c3838', 2.7, pen => { pen.moveTo(903,424); pen.lineTo(933,407); });
  stroke(ctx, '#cab27a', 1, pen => { pen.moveTo(903,424); pen.lineTo(898,427); });
  ellipse(ctx, 1059, 418, 13, 6, '#2c2c29');
  ellipse(ctx, 1059, 416, 11, 4, '#74604c');
  ellipse(ctx, 1059, 416, 7, 2.3, '#222726');
}

function paintChest(ctx, open) {
  ellipse(ctx, 705, 581, 129, 26, '#1719189e');
  const body = gradient(ctx, 0, 509, 0, 580, [[0,'#6f513e'],[.48,'#4f342c'],[1,'#342a27']]);
  polygon(ctx, [[593,507],[755,511],[797,490],[797,555],[756,580],[595,569]], body, '#262222', 2.5);
  polygon(ctx, [[755,511],[797,491],[797,555],[755,579]], '#42332d', '#282424', 2);
  const lid = gradient(ctx, 0, 474, 0, 523, [[0,'#987653'],[.22,'#73503b'],[.58,'#624636'],[1,'#352b29']]);
  if (open) {
    polygon(ctx, [[600,513],[610,480],[757,469],[797,489],[758,521]], '#302822', '#181c1c', 3);
    shape(ctx, lid, pen => {
      pen.moveTo(609, 490); pen.lineTo(602, 469); pen.quadraticCurveTo(594, 440, 617, 435);
      pen.lineTo(755, 428); pen.quadraticCurveTo(786, 429, 800, 450); pen.lineTo(795, 489);
    }, '#2e2724', 3);
    polygon(ctx, [[619,447],[754,439],[784,454],[783,479],[618,481]], '#604736', '#a9845b');
    polygon(ctx, [[651,510],[684,491],[752,494],[732,518]], '#d1bd8c', '#614834');
    stroke(ctx, '#8e694a', 1, pen => { pen.moveTo(654,510); pen.lineTo(706,507); pen.lineTo(749,495); });
    ellipse(ctx, 706, 507, 6, 3.5, '#a34736');
  } else {
    shape(ctx, lid, pen => {
      pen.moveTo(592, 513); pen.quadraticCurveTo(592, 485, 616, 478);
      pen.lineTo(755, 468); pen.quadraticCurveTo(784, 469, 800, 492);
      pen.lineTo(798, 510); pen.lineTo(759, 531); pen.lineTo(593, 526);
    }, '#2c2423', 2.4);
    stroke(ctx, '#b18a5f', 2, pen => { pen.moveTo(606,490); pen.quadraticCurveTo(670,475,748,477); });
  }
  for (const x of [612, 736]) {
    polygon(ctx, [[x,open ? 518 : 485],[x+13,open ? 519 : 482],[x+14,571],[x,570]], '#46453b', '#2d2924');
    for (const y of [535, 561]) ellipse(ctx, x+6, y, 2.3, 2.3, '#a28a63');
  }
  for (const [y, end] of [[540,733],[552,730],[561,732]]) {
    stroke(ctx, '#b1815557', 1, pen => { pen.moveTo(628,y); pen.bezierCurveTo(649,y+3,704,y-2,end,y+6); });
  }
  polygon(ctx, [[649,open?526:510],[715,open?528:513],[711,552],[652,550]], '#9b7b4d', '#3d3128', 2);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#463a2d';
    ctx.fillRect(655+i*14, open?531:516, 11, 11);
    stroke(ctx, '#bb9b64', 1, pen => { pen.moveTo(657+i*14,open?536:521); pen.lineTo(663+i*14,open?536:521); });
  }
  ellipse(ctx, 685, 540, 3.5, 3.2, '#382b24');
  polygon(ctx, [[683,540],[687,540],[688,546],[682,546]], '#382b24');
}

function paintMara(ctx) {
  ellipse(ctx, 247, 581, 93, 16, '#191e1e8f');
  const coat = gradient(ctx, 191, 403, 293, 482, [[0,'#2c3638'],[.4,'#40514b'],[.72,'#52605a'],[1,'#222d31']]);
  const skin = gradient(ctx, 229, 310, 271, 377, [[0,'#b49278'],[.7,'#97735e'],[1,'#654b43']]);

  polygon(ctx, [[224,493],[249,492],[246,569],[232,579],[216,574]], '#222a2e', '#161e23', 2);
  polygon(ctx, [[251,496],[278,496],[273,569],[285,574],[286,582],[257,582],[252,569]], '#293036', '#171f23', 2);
  polygon(ctx, [[220,564],[243,563],[240,577],[219,581],[208,576],[208,570]], '#322923', '#171c1f', 2);
  stroke(ctx, '#a69779', 1, pen => { pen.moveTo(258,568); pen.lineTo(272,570); });
  shape(ctx, coat, pen => {
    pen.moveTo(220, 379); pen.quadraticCurveTo(239, 361, 253, 374);
    pen.quadraticCurveTo(280, 377, 289, 406); pen.quadraticCurveTo(278, 462, 289, 514);
    pen.quadraticCurveTo(264, 524, 253, 515); pen.lineTo(249, 526);
    pen.quadraticCurveTo(208, 522, 192, 514); pen.quadraticCurveTo(205, 460, 209, 415);
    pen.quadraticCurveTo(206, 391, 220, 379);
  }, '#1c282b', 2.2);
  stroke(ctx, '#81918a6f', 2.3, pen => { pen.moveTo(246,414); pen.quadraticCurveTo(241,459,244,506); });
  for (const y of [431,449,467]) ellipse(ctx, 252, y, 2.2, 2.2, '#bda178');
  shape(ctx, '#333e3e', pen => {
    pen.moveTo(269, 386); pen.quadraticCurveTo(288, 393, 286, 418);
    pen.lineTo(290, 454); pen.lineTo(277, 470); pen.lineTo(261, 459);
    pen.lineTo(267, 444); pen.quadraticCurveTo(253, 410, 269, 386);
  }, '#283336', 1.7);
  shape(ctx, skin, pen => {
    pen.moveTo(277, 460); pen.lineTo(287, 454); pen.quadraticCurveTo(296, 461, 292, 474);
    pen.quadraticCurveTo(284, 481, 279, 473);
  }, '#4f433c');

  stroke(ctx, '#36302a', 8, pen => { pen.moveTo(263,389); pen.quadraticCurveTo(237,426,210,459); });
  stroke(ctx, '#ac835b', 3.5, pen => { pen.moveTo(263,389); pen.quadraticCurveTo(237,426,210,459); });
  shape(ctx, gradient(ctx, 174,456,225,510,[[0,'#ad7e52'],[.42,'#805537'],[1,'#4d332a']]), pen => {
    pen.moveTo(180, 458); pen.lineTo(218, 451); pen.lineTo(233, 487);
    pen.quadraticCurveTo(229, 501, 188, 505); pen.quadraticCurveTo(181, 496, 180, 458);
  }, '#372b26', 2.4);
  shape(ctx, '#966a46', pen => {
    pen.moveTo(180,458); pen.lineTo(218,451); pen.lineTo(231,473);
    pen.quadraticCurveTo(215,482,188,481);
  }, '#513a2d', 1.5);
  ctx.fillStyle = '#c3a277';
  ctx.fillRect(205,473,8,8);
  ctx.fillStyle = '#59422d';
  ctx.fillRect(207,475,4,4);

  shape(ctx, skin, pen => {
    pen.moveTo(230, 322); pen.quadraticCurveTo(253, 307, 263, 329); pen.lineTo(268, 343);
    pen.lineTo(279, 353); pen.lineTo(270, 357); pen.lineTo(269, 371);
    pen.quadraticCurveTo(264, 377, 254, 373); pen.lineTo(252, 390);
    pen.lineTo(229, 387); pen.lineTo(237, 365);
  }, '#54483e', 1.2);
  shape(ctx, gradient(ctx, 216,324,260,370,[[0,'#232628'],[.5,'#503a32'],[1,'#342827']]), pen => {
    pen.moveTo(228, 366); pen.quadraticCurveTo(209, 351, 219, 327);
    pen.quadraticCurveTo(220, 311, 243, 313); pen.quadraticCurveTo(266, 312, 266, 334);
    pen.quadraticCurveTo(253, 328, 247, 338); pen.quadraticCurveTo(245, 352, 238, 361);
    pen.lineTo(237, 375); pen.lineTo(220, 387); pen.lineTo(216, 379);
  }, '#2a2626', 2);
  ellipse(ctx, 219, 351, 12, 15, '#3c2e2b', -.45);
  stroke(ctx, '#c19872a0', 2, pen => { pen.moveTo(224,329); pen.quadraticCurveTo(234,315,252,319); });
  stroke(ctx, '#433535', 1.6, pen => { pen.moveTo(261,345); pen.lineTo(267,345); });
  stroke(ctx, '#694940', 1.1, pen => { pen.moveTo(264,365); pen.lineTo(269,365); });
  ellipse(ctx, 242, 355, 4, 5.5, '#ab7963', -.15);
  ellipse(ctx, 242, 361, 2, 2, '#e4bb81');

  shape(ctx, gradient(ctx, 0,374,0,423,[[0,'#cf5e4a'],[.48,'#a84036'],[1,'#612e30']]), pen => {
    pen.moveTo(224, 373); pen.quadraticCurveTo(241, 386, 257, 377); pen.lineTo(264, 386);
    pen.quadraticCurveTo(258, 394, 244, 394); pen.quadraticCurveTo(233, 405, 215, 407);
    pen.quadraticCurveTo(203, 408, 188, 422); pen.lineTo(166, 419); pen.lineTo(176, 408);
    pen.quadraticCurveTo(191, 393, 214, 391); pen.quadraticCurveTo(221, 389, 224, 373);
  }, '#66302c', 1.4);
  stroke(ctx, '#ef977167', 1.8, pen => { pen.moveTo(177,413); pen.quadraticCurveTo(194,399,215,399); pen.lineTo(235,390); });
}

function paintTomas(ctx, time, met) {
  ctx.save();
  ctx.translate(0, Math.sin(time * 1.35) * 2.6);
  ctx.globalAlpha = met ? .98 : .57;
  ctx.fillStyle = glow(ctx, 812, 323, 137, [[0,'#b1d8cb39'],[.52,'#9cc6bb22'],[1,'#9cc6bb00']]);
  ctx.fillRect(673, 184, 280, 280);
  const spirit = gradient(ctx, 0, 273, 0, 426, [[0,'#c0d8cb'],[.42,'#779e95db'],[.78,'#70988f9e'],[1,'#aec8b400']]);
  shape(ctx, spirit, pen => {
    pen.moveTo(794, 310); pen.quadraticCurveTo(773, 315, 758, 334);
    pen.quadraticCurveTo(751, 350, 768, 381); pen.quadraticCurveTo(780, 399, 754, 426);
    pen.quadraticCurveTo(793, 433, 813, 417); pen.quadraticCurveTo(850, 437, 874, 419);
    pen.quadraticCurveTo(848, 396, 862, 371); pen.quadraticCurveTo(877, 345, 856, 327);
    pen.quadraticCurveTo(843, 312, 822, 308);
  });
  stroke(ctx, '#e2f1d38c', 1.6, pen => {
    pen.moveTo(786,318); pen.quadraticCurveTo(763,326,758,343);
    pen.moveTo(842,319); pen.quadraticCurveTo(865,328,866,350);
  });
  polygon(ctx, [[792,309],[806,332],[797,352],[778,330]], '#425f60b5', '#c1dac185');
  polygon(ctx, [[822,311],[811,331],[825,348],[841,325]], '#466664a3', '#c1dac185');
  stroke(ctx, '#486b68a8', 3, pen => { pen.moveTo(810,337); pen.quadraticCurveTo(822,371,813,405); });
  for (const y of [352,369,386]) ellipse(ctx, 819, y, 2.1, 2.2, '#d0e7cec7');
  stroke(ctx, '#b4d2be74', 2, pen => { pen.moveTo(852,358); pen.quadraticCurveTo(842,380,824,380); });

  shape(ctx, gradient(ctx, 781,250,833,308,[[0,'#eef0d2'],[.34,'#c4dac1'],[1,'#819f93']]), pen => {
    pen.moveTo(785, 274); pen.quadraticCurveTo(781, 251, 800, 243);
    pen.quadraticCurveTo(826, 235, 832, 253); pen.lineTo(833, 276);
    pen.lineTo(826, 301); pen.quadraticCurveTo(813, 320, 800, 306);
    pen.lineTo(793, 295); pen.lineTo(784, 288); pen.lineTo(792, 282);
  }, '#ccdfc68c', 1.4);
  shape(ctx, '#dee5c9', pen => {
    pen.moveTo(785,291); pen.quadraticCurveTo(797,289,804,296);
    pen.quadraticCurveTo(814,299,825,280); pen.quadraticCurveTo(827,303,808,316);
    pen.quadraticCurveTo(794,314,785,291);
  });
  stroke(ctx, '#52746f', 2, pen => {
    pen.moveTo(789,272); pen.quadraticCurveTo(795,268,801,272);
    pen.moveTo(807,272); pen.quadraticCurveTo(812,268,818,273);
    pen.moveTo(797,298); pen.quadraticCurveTo(804,298,811,296);
  });
  ellipse(ctx, 795,276,1.7,1.7,'#345853');
  ellipse(ctx, 812,276,1.7,1.7,'#345853');
  shape(ctx, '#4a6463', pen => {
    pen.moveTo(781,263); pen.quadraticCurveTo(782,247,793,241);
    pen.quadraticCurveTo(822,233,836,251); pen.lineTo(838,262);
    pen.quadraticCurveTo(797,255,777,269);
  }, '#9ebaab', 1.5);
  stroke(ctx, '#eff9da99', 1.3, pen => { pen.moveTo(785,253); pen.quadraticCurveTo(809,240,831,252); });
  ctx.restore();
}

function paintLamplight(ctx, time) {
  const radius = 278 + Math.sin(time * 6) * 5;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = glow(ctx, 977, 376, radius, [[0,'#f497398f'],[.24,'#ed9d464d'],[.59,'#c4782b27'],[1,'#b3712900']]);
  ctx.fillRect(680, 93, 520, 548);
  ctx.fillStyle = glow(ctx, 933, 231, 118, [[0,'#e3a7674d'],[1,'#f4a74f00']]);
  ctx.fillRect(806, 102, 252, 255);
  ctx.restore();

  ctx.save();
  ctx.translate(948, 247);
  ctx.rotate(-.067);
  ctx.textAlign = 'center';
  ctx.font = '600 31px Georgia, serif';
  ctx.fillStyle = '#ffdda0';
  ctx.shadowColor = '#ffb553';
  ctx.shadowBlur = 13 + Math.sin(time * 4) * 2;
  ctx.fillText(SIGNAL, 0, 0);
  stroke(ctx, '#e9b87555', 1, pen => { pen.moveTo(-42,9); pen.quadraticCurveTo(0,15,42,9); });
  ctx.restore();
}

function paintLamp(ctx, state, time) {
  const lit = state.lamp === 'lit';
  if (lit) {
    ctx.fillStyle = glow(ctx, 973, 377, 84, [[0,'#ffc065ba'],[.28,'#f9a04460'],[1,'#f9a04400']]);
    ctx.fillRect(889, 293, 168, 152);
  }
  const brass = gradient(ctx, 938, 0, 1008, 0, [[0,'#46372b'],[.31,'#9b774d'],[.61,lit?'#face78':'#b69765'],[.83,'#745739'],[1,'#44352c']]);
  stroke(ctx, '#85734e', 3, pen => {
    pen.moveTo(994,405); pen.bezierCurveTo(1022,399,1025,369,992,365);
  });
  ellipse(ctx, 971, 431, 42, 10, '#392b24a8');
  ellipse(ctx, 970, 425, 36, 10.5, '#4b392d', 0);
  ellipse(ctx, 970, 419, 34, 10, brass, 0);
  polygon(ctx, [[948,409],[950,394],[992,394],[995,410],[1001,417],[940,417]], brass, '#554333', 1.8);
  ellipse(ctx, 971, 399, 25, 6, '#674e36');
  shape(ctx, gradient(ctx, 951,342,989,400,[[0,'#b5c0a96e'],[.44,lit?'#d992505c':'#5f5a4e66'],[1,'#d4b37860']]), pen => {
    pen.moveTo(960, 338); pen.quadraticCurveTo(961, 355, 953, 368);
    pen.quadraticCurveTo(943,389,959,397); pen.lineTo(988,396);
    pen.quadraticCurveTo(999,384,990,368); pen.quadraticCurveTo(980,355,984,338);
  }, '#c7b484a1', 1.4);
  stroke(ctx, '#f4dfae70', 1.3, pen => { pen.moveTo(961,354); pen.quadraticCurveTo(947,377,954,385); });
  if (lit) {
    const bend = Math.sin(time * 8) * 3.5;
    shape(ctx, gradient(ctx, 975, 368, 975, 395, [[0,'#ffcf5c'],[.62,'#fff2a2'],[1,'#fff8d0']]), pen => {
      pen.moveTo(973, 392); pen.bezierCurveTo(961, 390, 964, 378, 974+bend, 365);
      pen.bezierCurveTo(971+bend, 377, 988, 383, 973, 392);
    });
    ellipse(ctx, 973, 389, 3, 5, '#fffce0');
  } else {
    stroke(ctx, '#35322c', 3, pen => { pen.moveTo(974,395); pen.lineTo(973,386); });
  }
  polygon(ctx, [[939,370],[947,361],[954,329],[986,329],[997,360],[1008,370],[999,376],[947,376]], brass, '#5a4836', 1.8);
  stroke(ctx, lit?'#ffe3a1':'#bc9e6a', 1.6, pen => { pen.moveTo(943,368); pen.quadraticCurveTo(969,372,1003,368); });
  ellipse(ctx, 970, 329, 17, 4, '#a88b61');
  ellipse(ctx, 970, 325, 12, 4, '#66513c');
  ellipse(ctx, 970, 321, 5, 4, '#b59261');
  for (const x of [956,964,973,982,990]) {
    ellipse(ctx,x,367,2.2,1.3,lit?'#ffe3a1':'#4f3d2e');
  }
}

function shadeEdges(ctx) {
  ctx.fillStyle = glow(ctx, 605, 335, 703, [[0,'#0d151900'],[.55,'#0d151900'],[.86,'#10171955'],[1,'#101719c0']]);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function paintHotspots(ctx, time, active, state) {
  for (const spot of HOTSPOTS) {
    const selected = active === spot.id;
    const primary = Boolean(spot.outline);
    if (state.ended && !primary) continue;
    const [x, y] = spot.mark;
    const pulse = .5 + .5 * Math.sin(time * 2.3 + x * .036);
    const color = spot.id === 'tomas' ? '185,226,212' : '255,211,140';
    const trace = spot.id === 'chest' && state.chestOpen
      ? [[591,466],[612,434],[760,427],[797,451],[804,493],[802,561],[762,590],[593,574]]
      : spot.outline;
    if (primary || selected) {
      ctx.save();
      ctx.shadowBlur = selected ? 12 : 6;
      ctx.shadowColor = `rgba(${color},.9)`;
      stroke(ctx, `rgba(${color},${selected ? .94 : .23 + .24*pulse})`, selected ? 2 : 1.3, pen => {
        if (trace) {
          pen.moveTo(...trace[0]);
          for (const point of trace.slice(1)) pen.lineTo(...point);
          pen.closePath();
        } else {
          pen.roundRect(spot.x, spot.y, spot.w, spot.h, 12);
        }
      });
      ctx.restore();
    }
    ellipse(ctx, x, y, 16, 16, glow(ctx, x, y, 16, [[0,`rgba(${color},.34)`],[1,`rgba(${color},0)`]]));
    polygon(ctx, [[x,y-7],[x+7,y],[x,y+7],[x-7,y]], '#20292bee', `rgba(${color},${selected ? 1 : .6 + pulse * .25})`, 1.3);
    ellipse(ctx, x, y, 2.3, 2.3, `rgba(${color},.93)`);
  }
}

function paintKey(ctx) {
  ctx.translate(36, 22);
  ctx.rotate(-.43);
  const brass = gradient(ctx, 0,-12,0,12,[[0,'#ffe2a2'],[.4,'#d8af6e'],[1,'#856240']]);
  polygon(ctx, [[-10,-2],[24,-2],[24,6],[19,6],[19,3],[15,3],[15,8],[10,8],[10,2],[-10,2]], brass, '#4d382b', 1);
  stroke(ctx, '#8c623b', 6, pen => pen.ellipse(-15,0,9,7,0,0,TAU));
  stroke(ctx, brass, 4, pen => pen.ellipse(-15,-1,9,7,0,0,TAU));
  stroke(ctx, '#fff0b6be', 1, pen => { pen.moveTo(-10,-2); pen.lineTo(22,-2); });
}

function paintFlask(ctx) {
  ctx.translate(34, 22);
  ctx.rotate(.25);
  polygon(ctx, [[-4,-13],[4,-13],[5,-6],[10,-1],[9,13],[5,16],[-7,16],[-10,12],[-10,-1],[-5,-6]],
    gradient(ctx,-10,0,10,0,[[0,'#455b54'],[.3,'#91a690'],[.52,'#6f8a75'],[1,'#3d534c']]), '#263632', 1.5);
  polygon(ctx, [[-4,-17],[4,-17],[5,-12],[-5,-12]], '#b77950', '#493b34');
  polygon(ctx, [[-9,3],[9,3],[8,11],[-9,11]], '#c0ac81');
  stroke(ctx, '#4c665a', 1, pen => { pen.moveTo(-5,6); pen.lineTo(4,6); });
  stroke(ctx, '#e6ebc6b9', 1.2, pen => { pen.moveTo(-5,-4); pen.lineTo(-7,1); });
}
