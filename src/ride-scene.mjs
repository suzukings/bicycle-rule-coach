import bicycle from './ride-photo-bicycle.mjs';
import scooter from './ride-photo-scooter.mjs';
import wheelchair from './ride-photo-wheelchair.mjs';
import sidewalk from './ride-photo-sidewalk.mjs';

const scenes = {
  bicycle: { image: bicycle, centerX: .45, centerY: .30, zoom: .20 },
  scooter: { image: scooter, centerX: .46, centerY: .46, zoom: .25 },
  wheelchair: { image: wheelchair, centerX: .49, centerY: .41, zoom: .22 },
  sidewalk: { image: sidewalk, centerX: .52, centerY: .39, zoom: .20 },
  'intersection-red': { image: bicycle, centerX: .45, centerY: .29, zoom: .10 },
  'intersection-green': { image: bicycle, centerX: .45, centerY: .29, zoom: .10 },
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Ride scene could not be loaded'));
    image.src = src;
  });
}

function circle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
}

function drawSignal(context, x, y, spacing, active) {
  const radius = spacing * .38;
  context.fillStyle = '#667580';
  context.fillRect(x - spacing * .65, y - radius * 1.45, spacing * 3.3, radius * 2.9);
  const colors = ['#43f69a', '#ffce48', '#fc3b43'];
  for (const [slot, color] of colors.entries()) {
    const center = x + slot * spacing;
    circle(context, center, y, radius * 1.24);
    context.fillStyle = '#151e26';
    context.fill();
    circle(context, center, y, radius);
    context.fillStyle = slot === active ? color : '#2d3942';
    context.fill();
  }
}

function drawBicycleFixtures(context) {
  // The crossing has the same controlled lamp and sign artwork as the
  // earlier staged demo. Inference sees only the composed pixels.
  drawSignal(context, 312, 27, 22, 2);
  drawSignal(context, 115, 58, 17, 0);
  context.save();
  context.translate(474, 78);
  circle(context, 0, 0, 23);
  context.fillStyle = '#0b56bb';
  context.fill();
  context.strokeStyle = '#f3f5f7';
  context.lineWidth = 2;
  context.lineJoin = 'round';
  circle(context, -9, 6, 5.8);
  context.stroke();
  circle(context, 9, 6, 5.8);
  context.stroke();
  context.beginPath();
  context.moveTo(-9, 6);
  context.lineTo(-4, -4);
  context.lineTo(5, -4);
  context.lineTo(-1, 6);
  context.lineTo(-9, 6);
  context.moveTo(-1, 6);
  context.lineTo(-7, -8);
  context.lineTo(-10, -8);
  context.moveTo(9, 6);
  context.lineTo(5, -8);
  context.lineTo(10, -8);
  context.stroke();
  context.restore();
}

function drawStationFixture(context) {
  // The pedestrian lamp is intentionally separate from the two horizontal
  // road-vehicle lamps. This is scene artwork, not a detector result.
  context.fillStyle = '#697473';
  context.fillRect(355, 106, 4, 72);
  context.fillStyle = '#25353b';
  context.fillRect(346, 102, 22, 37);
  context.fillStyle = '#402529';
  context.fillRect(349, 105, 16, 14);
  context.fillStyle = '#283e3d';
  context.fillRect(349, 122, 16, 14);
  context.fillStyle = '#fa635e';
  circle(context, 357, 108.6, 1.9);
  context.fill();
  context.strokeStyle = '#fa635e';
  context.lineWidth = 1.6;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(357, 112);
  context.lineTo(357, 115);
  context.moveTo(353.8, 113);
  context.lineTo(360.2, 113);
  context.moveTo(355.4, 118);
  context.lineTo(357, 115);
  context.lineTo(358.6, 118);
  context.stroke();
}

function renderWorld(image, mode) {
  const world = document.createElement('canvas');
  world.width = 500;
  world.height = 281;
  const context = world.getContext('2d');
  if (!context) throw new Error('Ride scene canvas is unavailable');
  context.drawImage(image, 0, 0, world.width, world.height);
  if (mode === 'bicycle') drawBicycleFixtures(context);
  if (mode === 'wheelchair') drawStationFixture(context);
  if (mode === 'intersection-red' || mode === 'intersection-green') {
    drawSignal(context, 312, 31, 24, mode === 'intersection-red' ? 2 : 0);
  }
  return world;
}

export async function createRideScene() {
  const worlds = Object.fromEntries(await Promise.all(Object.entries(scenes).map(async ([mode, scene]) => [
    mode, renderWorld(await loadImage(scene.image), mode),
  ])));

  return {
    draw(canvas, { mode, progress }) {
      const scene = scenes[mode] ?? scenes.bicycle;
      const world = worlds[mode] ?? worlds.bicycle;
      const context = canvas.getContext('2d');
      if (!context || !canvas.width || !canvas.height) return;
      const fraction = Math.max(0, Math.min(1, Number(progress) || 0));
      const motion = fraction * fraction * (3 - 2 * fraction);
      const scale = 1 + scene.zoom * motion;
      const width = world.width / scale;
      const height = world.height / scale;
      const left = (world.width - width) * scene.centerX;
      const top = (world.height - height) * scene.centerY;
      context.drawImage(world, left, top, width, height, 0, 0, canvas.width, canvas.height);
    },
  };
}
