import owlPic from '@/assets/og/owl.png';
import sealPic from '@/assets/og/ukm.png';
import { figureNow } from '../curriculum/figures';
import { metaOf } from '../curriculum/meta';
import { UI } from '../i18n/ui';
import { paintHex, type Theme } from '../render/palette';
import { buildScene } from '../render/scene';
import { boardMarkup, defsMarkup } from '../render/svg';
import { CLUB, NAME, SITE, UNIVERSITY } from '../site';
import { drawing, type Drawing } from './drawing';
import { saveAs } from './save';
import { benchOf, langNow, live, session, statusOf, unsoldered, ws } from './state';

const W = 1600, H = 1130;
const INK: Record<Theme, { paper: string; rail: string; ink: string; soft: string; grid: string }> = {
  light: { paper: '#f3efe6', rail: '#eae4d7', ink: '#1b2430', soft: '#4a5361', grid: '#bcd0d6' },
  dark: { paper: '#0d131a', rail: '#111a23', ink: '#efeae0', soft: '#aab3ba', grid: '#1c2d3a' },
};
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function board(theme: Theme): Drawing {
  const f = session.get().figure ?? figureNow('uno')!;
  const w = ws.get();
  const b = benchOf(w, f);
  const scene = buildScene(f.board);
  return {
    svg: `<defs>${defsMarkup(theme)}</defs>${boardMarkup(scene, { theme, pcb: w.pcb, wobble: w.wobble / 100, placed: new Set(b.placed), font: 'sans-serif' })}`,
    box: scene.view,
    reads: live.get().sim.read,
    count: `${b.placed.length}/${Object.keys(f.board.parts).length}`,
  };
}

/** One drafting sheet: the bench as it stands, its readings and a title block. */
export async function render(): Promise<Blob> {
  const w = ws.get();
  const lang = langNow();
  const theme = (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') satisfies Theme;
  const c = INK[theme];
  const m = metaOf(w.figure);
  const f = session.get().figure;
  const d = drawing.current?.() ?? board(theme);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  const face = getComputedStyle(document.body).fontFamily;
  const write = (s: string, x: number, y: number, size: number, weight = 500, color = c.ink, align: CanvasTextAlign = 'left', wide = Infinity) => {
    g.font = `${weight} ${size}px ${face}`; g.fillStyle = color; g.textAlign = align;
    let t = s;
    while (g.measureText(t).width > wide && t.length > 4) t = `${t.slice(0, -2).trimEnd()}…`;
    g.fillText(t, x, y);
  };
  g.fillStyle = c.paper; g.fillRect(0, 0, W, H);
  g.strokeStyle = c.grid;
  for (let i = 0; i <= W; i += 16) { g.lineWidth = i % 80 ? 0.5 : 1; g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); }
  for (let i = 0; i <= H; i += 16) { g.lineWidth = i % 80 ? 0.5 : 1; g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
  g.strokeStyle = c.ink; g.lineWidth = 3; g.strokeRect(32, 32, W - 64, H - 64);

  const [aw, ah] = [1010, 740];
  if (d.pic) {
    g.drawImage(await load(d.pic(aw, ah)), 60, 152, aw, ah);
    g.lineWidth = 2; g.strokeRect(60, 152, aw, ah);
  } else {
    const [bx, by, bw, bh] = d.box!, k = Math.min(aw / bw, ah / bh);
    const pic = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bx} ${by} ${bw} ${bh}" width="${Math.round(bw * 2)}" height="${Math.round(bh * 2)}">${d.svg}</svg>`;
    g.drawImage(await load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(pic)}`), 64 + (aw - bw * k) / 2, 150 + (ah - bh * k) / 2, bw * k, bh * k);
  }

  write(m.name[lang], 64, 100, 38, 850, c.ink, 'left', 1060);
  write(d.sub ?? m.sub[lang], 64, 132, 20, 500, c.soft, 'left', 1000);
  const x = 1120;
  g.fillStyle = c.rail; g.fillRect(x - 24, 33.5, W - x - 9.5, 876);
  g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 24, 33); g.lineTo(x - 24, 910); g.moveTo(33, 910); g.lineTo(W - 33, 910); g.stroke();
  let y = 92;
  const head = (s: string) => { write(s, x, y, 21, 800); y += 34; };
  const row = (a: string, b: string, color = c.ink, wide = 175) => { write(a, x, y, 18, 500, c.soft, 'left', 416 - wide); write(b, W - 64, y, 18, 700, color, 'right', wide); y += 29; };
  head(UI.bench[lang]);
  row(UI.parts[lang], d.count);
  if (f) {
    const b = benchOf(w, f);
    row(UI.toSolder[lang], String(unsoldered(f, b).length));
    const s = statusOf(f, b, session.get());
    row(UI.status[lang], { 'BARE PCB': UI.sBare, ASSEMBLING: UI.sBuild, SOLDERING: UI.sSolder, READY: UI.sReady, POWERED: UI.sPower, RUNNING: UI.sRun, 'FAULT!': UI.sFault }[s][lang]);
  }
  y += 22;
  if (d.reads.length) {
    head(UI.measured[lang]);
    d.reads.slice(0, 9).forEach((r) => row(r.label[lang], typeof r.value === 'string' ? r.value : r.value[lang], r.state === 'bad' ? paintHex('red.r', theme, w.pcb) : c.ink));
    y += 22;
  }
  const hook = d.hook ?? f?.hook ?? [];
  if (hook.length && y < 780) {
    head(UI.wiring[lang]);
    hook.slice(0, Math.floor((900 - y) / 29)).forEach(([a, b]) => row(a, b, c.ink, d.hook ? 340 : 240));
  }

  const logo = await load(owlPic.src).catch(() => null);
  const seal = await load(sealPic.src).catch(() => null);
  if (logo) g.drawImage(logo, 60, 938, 128, 128);
  write(NAME, 212, 990, 34, 850);
  write(`${CLUB}, ${UNIVERSITY}`, 212, 1024, 20, 600, c.ink, 'left', 640);
  write(new URL(SITE).host, 212, 1054, 18, 500, c.soft);
  if (seal) { g.fillStyle = '#fdfcf8'; g.beginPath(); g.arc(W - 128, 1002, 66, 0, Math.PI * 2); g.fill(); g.drawImage(seal, W - 190, 940, 124, 124); }
  write(new Date().toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), W - 220, 990, 20, 600, c.ink, 'right');
  if (m.no) write(m.track[lang], W - 220, 1022, 18, 500, c.soft, 'right');
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('blob'))), 'image/png'));
}
export async function download() {
  const m = metaOf(ws.get().figure);
  saveAs(`voltcraft-${m.id === 'sandbox' ? 'rakitan' : m.id}.png`, await render());
}
