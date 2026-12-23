/** Big screen. It keeps animating during a network cut and never shows an error. */
import '../common/base.css';
import './style.css';
import { connectToServer } from '../common/socket.dom.ts';
import { animateStage } from '../common/stage-view.dom.ts';
import { Stage } from '../common/stage.ts';
import { applyTheme } from '../common/theme.ts';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

applyTheme(document.documentElement);
const canvas = element<HTMLCanvasElement>('scene');
const panel = element('change');
const stage = new Stage(canvas.width);
let shown: Stage['change'];

connectToServer({
  hello: { type: 'bonjour', role: 'ecran' },
  onMessage: (message) => {
    if (message.type === 'etat') element('invite').hidden = message.mode !== 'local';
    stage.handle(message, Date.now());
  },
});

animateStage(canvas, stage, (now) => {
  const change = stage.change && now < stage.change.until ? stage.change : undefined;
  if (change === shown) return;
  shown = change;
  panel.hidden = !change;
  if (!change) return;
  element('who').textContent = change.nickname;
  element('lines').replaceChildren(
    ...change.lines.map(({ before, after }) =>
      Object.assign(document.createElement('li'), { textContent: `${before} → ${after}` }),
    ),
  );
});
