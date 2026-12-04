import { agent, CAST, ORDER, INK, PAPER, INKS, svgDoc } from './cast.js';
export const VIEWS = {};
VIEWS.lineup = { w: 1920, h: 720, render() {
  let s = '';
  ORDER.forEach((id, i) => { s += agent(id, { x: 200 + i * 300, y: 520, s: 1.2 }); });
  ORDER.forEach((id, i) => { s += agent(id, { x: 200 + i * 300, y: 690, s: 0.45, silhouette: INK }); });
  return svgDoc(1920, 720, s, PAPER);
}};
const EXS = ['neutral','happy','smug','sleepy','wide','panic','triumph','error','suspicious','determined','thinking','content'];
VIEWS.probe = { w: 1920, h: 1080, render() {
  let s = '';
  ORDER.forEach((id, i) => { s += agent(id, { x: 170 + i * 320, y: 330, s: 0.95, view: '3q' }); });
  ORDER.forEach((id, i) => EXS.forEach((e, j) => { s += agent(id, { x: 70 + j * 160, y: 520 + i * 95, s: 0.3, expr: e }); }));
  return svgDoc(1920, 1080, s, PAPER);
}};
import { FRAMES } from './frames.js';
Object.assign(VIEWS, FRAMES);
import { SHEETS } from './sheets.js';
Object.assign(VIEWS, SHEETS);
import { BOARDS } from './boards.js';
Object.assign(VIEWS, BOARDS);
import { PASS3 } from './pass3.js';
Object.assign(VIEWS, PASS3);
import { PASS4 } from './pass4.js';
Object.assign(VIEWS, PASS4);
