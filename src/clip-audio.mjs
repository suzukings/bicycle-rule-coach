// English 3D demo only. No camera input, text or user data leaves the device.
// Offsets select audio by the inference output, never by video position.
import { lines } from './clip-voice-en.mjs';

export function clipAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  let ctx, buffer, source, disposed = false;
  const controller = new AbortController();
  try { ctx = new Ctx(); } catch { return null; }
  const ready = (async () => {
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      // Called directly in the button handler, before awaiting any downloads.
      const resume = ctx.resume();
      const load = fetch('./training/audio/guide-en-v041.mp3', {signal:controller.signal}).then(async r => {
        if (!r.ok) throw new Error('Audio unavailable');
        return ctx.decodeAudioData(await r.arrayBuffer());
      });
      const cancelled = new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(new Error('Cancelled')),{once:true}));
      const data = await Promise.race([Promise.all([resume, load]), cancelled]);
      if (disposed || ctx.state !== 'running') return false;
      buffer = data[1];
      return true;
    } catch { return false; }
    finally { clearTimeout(timeout); }
  })();
  function stop() {
    if (!source) return;
    const node = source;
    source = undefined;
    node.onended = null;
    try { node.stop(); } catch {}
    node.disconnect();
  }
  function play(text, done) {
    const part = lines.get(text);
    if (!part || !buffer || disposed || ctx.state !== 'running') return false;
    stop();
    try {
      const node = source = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(ctx.destination);
      node.onended = () => {
        if (source !== node) return;
        source = undefined;
        node.disconnect();
        done?.();
      };
      node.start(0,part[0],part[1]);
      return true;
    } catch { stop(); return false; }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    controller.abort();
    stop();
    buffer = undefined;
    ctx.close().catch(()=>{});
  }
  return {ready,play,stop,dispose};
}
