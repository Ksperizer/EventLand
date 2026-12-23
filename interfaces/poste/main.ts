/** Code station: key, home, creation and editing views. */
import '../common/base.css';
import './style.css';
import {
  ACCESSORIES,
  type Accessory,
  type Color,
  COLORS,
  initialProperties,
  type Movement,
  MOVEMENTS,
  type Properties,
} from '../../partage/domain/catalog.ts';
import { randomNickname } from '../../partage/domain/identity.ts';
import { formatProgram } from '../../partage/domain/program.ts';
import type { PublicCharacter, ServerMessage } from '../../partage/protocol/messages.ts';
import type { Link } from '../common/link.ts';
import { connectToServer } from '../common/socket.dom.ts';
import speedSource from '../common/speed.ts?raw';
import { animateStage } from '../common/stage-view.dom.ts';
import { Stage } from '../common/stage.ts';
import { applyTheme } from '../common/theme.ts';
import { Editing, type Feedback, speedValueRange } from './editing.ts';
import { watchInactivity } from './idle.ts';

const KEY_STORAGE = 'cle-poste';
const NOTICE_MS = 5000;

const element = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const programField = element<HTMLTextAreaElement>('program');
const codeField = element<HTMLInputElement>('code');
const views = ['key-view', 'home-view', 'create-view', 'edit-view'] as const;

let link: Link;
let editing: Editing | undefined;

function show(view: (typeof views)[number]): void {
  for (const id of views) element(id).hidden = id !== view;
}

function notify(text: string): void {
  const notice = element('notice');
  notice.textContent = text;
  notice.hidden = false;
  setTimeout(() => { notice.hidden = true; }, NOTICE_MS);
}

function home(): void {
  editing?.close();
  editing = undefined;
  codeField.value = '';
  show('home-view');
  codeField.focus();
}

/** A preview is a stage with a single character. */
function preview(canvasId: string) {
  const stage = new Stage(800);
  animateStage(element<HTMLCanvasElement>(canvasId), stage);
  return {
    reset: () => stage.handle({ type: 'depart', id: 'apercu' }, 0),
    show: (proprietes: Properties) => void stage.put({ id: 'apercu', pseudonyme: '', proprietes }),
  };
}

const createPreview = preview('create-preview');
const editPreview = preview('edit-preview');

// --- Creation ---

interface Choice {
  couleur: Color;
  accessoire: Accessory;
  mouvement: Movement;
}

const choice: Choice = { couleur: 'orange', accessoire: 'casquette', mouvement: 'tranquille' };
let nickname = '';

const chosenProperties = () => initialProperties(choice.couleur, choice.accessoire, choice.mouvement);

function reroll(): void {
  nickname = randomNickname(Math.random);
  element('nickname').textContent = nickname;
}

function fillChoices<Name extends keyof Choice>(name: Name, values: readonly Choice[Name][]): void {
  const buttons = values.map((value) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: value });
    button.addEventListener('click', () => {
      choice[name] = value;
      mark();
      createPreview.show(chosenProperties());
    });
    return button;
  });
  const mark = () => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.textContent === choice[name]));
  };
  mark();
  element(name).append(...buttons);
}

fillChoices('couleur', COLORS);
fillChoices('accessoire', ACCESSORIES);
fillChoices('mouvement', Object.keys(MOVEMENTS) as Movement[]);

element('new').addEventListener('click', () => {
  reroll();
  createPreview.reset();
  createPreview.show(chosenProperties());
  show('create-view');
});
element('reroll').addEventListener('click', reroll);
element('back').addEventListener('click', home);
element('send').addEventListener('click', () => {
  const sent = link.send({ type: 'creer', ...choice, pseudonyme: nickname });
  if (!sent) notify('Connexion perdue, réessaie dans un instant.');
});

// --- Editing ---

function refreshEditor(): void {
  const lines = programField.value.split('\n').length;
  element('numbers').textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  const range = speedValueRange(programField.value);
  const highlight = element('speed-line');
  highlight.hidden = !range;
  highlight.style.setProperty('--speed-line', String((range?.line ?? 0) - programField.scrollTop / highlight.offsetHeight));
}

function showFeedback({ kind, messages }: Feedback): void {
  const list = element('feedback');
  list.dataset.kind = kind;
  const texts = kind === 'ok' ? ['C’est appliqué : regarde le grand écran !'] : messages;
  list.replaceChildren(...texts.map((textContent) => Object.assign(document.createElement('li'), { textContent })));
}

function edit(character: PublicCharacter, code: string): void {
  editing?.close();
  editing = new Editing(character, {
    send: (message) => link.send(message),
    preview: editPreview.show,
    feedback: showFeedback,
  });
  editPreview.reset();
  editPreview.show(character.proprietes);
  element('name').textContent = character.pseudonyme;
  element('own-code').textContent = code;
  element('feedback').replaceChildren();
  element('behind').hidden = true;
  element('reveal').setAttribute('aria-expanded', 'false');
  programField.value = formatProgram(character.proprietes);
  const { vitesse } = character.proprietes;
  element('invite').textContent = `Remplace ${vitesse} par ${vitesse === 20 ? 50 : 20}`;
  show('edit-view');
  refreshEditor();
  const range = speedValueRange(programField.value)!;
  programField.focus();
  programField.setSelectionRange(range.start, range.end);
}

programField.addEventListener('input', () => {
  refreshEditor();
  editing?.type(programField.value);
});
programField.addEventListener('scroll', refreshEditor);
element('undo').addEventListener('click', () => {
  if (!editing) return;
  programField.value = editing.undo();
  refreshEditor();
});
element('next').addEventListener('click', home);
element('source').textContent = speedSource;
element('reveal').addEventListener('click', () => {
  const behind = element('behind');
  behind.hidden = !behind.hidden;
  element('reveal').setAttribute('aria-expanded', String(!behind.hidden));
});

// --- Connection ---

function askKey(error: string): void {
  sessionStorage.removeItem(KEY_STORAGE);
  element('key-error').textContent = error;
  element<HTMLInputElement>('key').value = '';
  show('key-view');
  element('key').focus();
}

function receive(message: ServerMessage, key: string): void {
  switch (message.type) {
    case 'etat':
      sessionStorage.setItem(KEY_STORAGE, key);
      if (!element('key-view').hidden) home();
      editing?.reconnected();
      break;
    case 'cree':
    case 'ouvert':
      edit(message.personnage, message.code);
      break;
    case 'refus':
      if (message.raison === 'cle') {
        link.stop();
        askKey(message.motif);
      } else notify(message.motif);
      break;
  }
}

function connect(key: string): void {
  link = connectToServer({
    hello: { type: 'bonjour', role: 'poste', cle: key },
    onMessage: (message) => receive(message, key),
  });
}

element('key-view').addEventListener('submit', (event) => {
  event.preventDefault();
  element('key-error').textContent = '';
  connect(element<HTMLInputElement>('key').value);
});
element('code-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!link.send({ type: 'ouvrir', code: codeField.value })) notify('Connexion perdue, réessaie dans un instant.');
});

const someoneIsThere = watchInactivity(
  (secondsLeft) => {
    const warning = element('warning');
    warning.hidden = secondsLeft === undefined;
    warning.textContent = `Retour à l’accueil dans ${secondsLeft} secondes. Touche une touche pour rester.`;
  },
  () => { if (element('key-view').hidden) home(); },
);
for (const type of ['keydown', 'pointerdown', 'pointermove']) addEventListener(type, someoneIsThere);

applyTheme(document.documentElement);
const storedKey = sessionStorage.getItem(KEY_STORAGE);
if (storedKey) connect(storedKey);
else askKey('');
