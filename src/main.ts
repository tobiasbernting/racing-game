import './fonts.css';
import './stage/style.css';
import { world } from './stage/world';
import { engineAudio } from './stage/audio';
import {
  targets,
  driver,
  garage,
  dt,
  step,
  recover,
  stage,
  surfaces,
  change,
  clamp,
  type Setup,
} from './stage/model';

const root = document.querySelector('#app')!;
const view = world();
let setup = garage();
try {
  const data = JSON.parse(localStorage.getItem('ss-1') || 'null');
  if (data) setup = { ...setup, ...data };
} catch {}
let saved = true;
function save() {
  try {
    localStorage.setItem('ss-1', JSON.stringify(setup));
  } catch {
    saved = false;
  }
}
const fresh = () => crypto.getRandomValues(new Uint32Array(2)).join('-');
const parse = (str: string) => /^([1-4])-([a-z0-9-]{1,48})$/i.exec(str.trim());
const code = parse(location.hash.slice(1));
let seed = code?.[2]?.toUpperCase() ?? fresh(),
  id = code ? Number(code[1]) - 1 : Math.floor(Math.random() * 4);
const key = () => id + 1 + '-' + seed;
let route = stage(seed),
  car = driver(),
  manual = false,
  hood = false,
  muted = false;
let medals = targets(route, id);
let state: 'menu' | 'garage' | 'race' | 'pause' | 'finish' = 'menu';
let reward = 0,
  record = false,
  count = 0,
  buffer = 0,
  previous = performance.now();
const keys = new Set<string>();
const clock = (time: number) => {
  const cs = Math.round(time * 100);
  return Math.floor(cs / 6000) + ':' + ((cs % 6000) / 100).toFixed(2).padStart(5, '0');
};
const button = (action: string, label: string, active = false) =>
  `<button data-action="${action}" class="${active ? 'active' : ''}">${label}</button>`;
const parts = ['engine', 'brakes', 'suspension'] as const;
const labels = ['Motor', 'Bromsar', 'Fjädring'];
const tyres = ['Allround', 'Grus / Sand', 'Dubbdäck', 'Asfalt'];
const select = (name: string, arr: string[], n: number) =>
  `<select id="${name}">${arr.map((t, i) => `<option value="${i}" ${i === n ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
function menu() {
  keys.clear();
  const b = surfaces[id]!,
    best = setup.bests[key()];
  let html = '';
  if (state === 'menu') {
    html = `<small>Specialsträcka &nbsp; / &nbsp; ${(route.length / 1000).toFixed(1)} km</small><h1>${b.place}</h1>
 <div class="row surfaces">${surfaces.map((s, i) => button('s' + i, s.name, i === id)).join('')}</div>
 <label for="seed">Bankod · inkludera siffran för underlag</label>
 <div class="row"><input id="seed" maxlength="50" value="${key()}" spellcheck="false">${button('apply', 'Ladda')}${button('new', 'Slumpa')}</div>
 <p>${best ? 'Rekord ' + clock(best) : 'Inget rekord'} &nbsp; · &nbsp; Guld ${clock(medals[0]!.time)}</p>
 <div class="row">${button('manual', manual ? 'Manuell' : 'Automat')}${button('garage', 'Verkstad')}</div>
 <button class="primary" data-action="race">Starta sträckan →</button>
 <p class="tip">Håll handbromsen genom kurvan. Släpp när mätaren är full för en fartboost.</p><p>WASD / pilar kör · Blanksteg handbroms · Q/E växla · C kamera · R bärgning (+5 s) · Esc paus</p>`;
  } else if (state === 'garage') {
    html = `<small>SRT 274 &nbsp; / &nbsp; 4WD</small><h1>Verkstad</h1>
 ${parts.map((p, i) => `<div class="part"><div>${labels[i]} &nbsp; ${setup[p]}/3<label>${['+9 % vridmoment', '+10 % bromskraft', 'Mer grepp utanför vägen'][i]}</label></div>${setup[p] === 3 ? 'Max' : button('p' + i, price(p) + ' kr')}</div>`).join('')}
 <div class="part">Däck ${select('tyres', tyres, setup.tyres)}</div>
 <p>Fritt däckbyte. Rätt däck ger 13 % mer grepp än allround. Fel specialdäck ger 14 % mindre.</p>
 ${button('menu', '← Tillbaka')}`;
  } else if (state === 'pause') {
    html = `<small>${b.place} / ${clock(car.time)}</small><h1>Paus</h1>
 <button class="primary" data-action="resume">Fortsätt</button><div class="row">${button('race', 'Starta om')}${button('menu', 'Avbryt')}</div>`;
  } else if (state === 'finish') {
    const medal = medals.find((m) => car.time <= m.time);
    html = `<small>${medal?.label ?? b.name} · ${record ? 'Nytt rekord' : 'I mål'}</small><h1>${clock(car.time)}</h1>
 <p>Inklusive ${car.penalty} s bärgning · Rekord ${clock(best!)}</p><p>${medals.map((m) => m.label + ' ' + clock(m.time)).join(' · ')}</p><h2>+ ${reward} kr</h2><p>Medalj +${medal?.bonus ?? 0} kr · ${car.drifts} sladdboostar +${driftBonus()} kr</p><p>Bankod &nbsp; ${key()}</p>
 <button class="primary" data-action="new">Ny sträcka →</button><div class="row">${button('race', 'Kör igen')}${button('garage', 'Verkstad')}</div>`;
  }
  root.innerHTML = `<section><header><em>RALLY <b>SS</b></em><span>${setup.credits} kr</span></header>${html}
 <footer>${button('audio', muted ? 'Ljud av' : 'Ljud på')} ${saved ? 'SRT 274 &nbsp; / &nbsp; 4WD' : 'Det gick inte att spara'}</footer></section>`;
  document.querySelector('#tyres')?.addEventListener('change', (e) => {
    setup.tyres = +(e.target as HTMLSelectElement).value;
    save();
    menu();
  });
  const field = document.querySelector<HTMLInputElement>('#seed');
  if (field)
    field.onkeydown = (e) => {
      if (e.key === 'Enter') action('apply');
    };
}
function price(p: (typeof parts)[number]) {
  return 750 * (1 + setup[p]);
}
function rebuild() {
  route = stage(seed);
  medals = targets(route, id);
  view.build(route, id);
  car = driver();
  state = 'menu';
  menu();
}
function race() {
  state = 'race';
  keys.clear();
  previous = performance.now();
  buffer = 0;
  const touch = (k: string, t: string) => `<button data-key="${k}">${t}</button>`;
  root.innerHTML = `<div class="hud"><progress max="${route.length}"></progress><div id="timer"></div><div id="note"></div>
 <div class="options">${button('camera', 'C')}${button('reset', 'R')}${button('pause', 'Paus')}</div>
 <div id="target"></div><div id="slide"></div><strong></strong><div id="dash"></div>
 <div class="touch left">${touch('ArrowLeft', '←')}${touch('ArrowRight', '→')}</div><div class="touch right">${manual ? touch('KeyQ', '−') + touch('KeyE', '+') : ''}${touch('Space', 'HB')}${touch('ArrowDown', 'Broms')}${touch('ArrowUp', 'Gas')}</div></div>`;
}
function action(a: string) {
  if (a === 'race') {
    car = driver();
    count = 2;
    if (window.AudioContext) {
      sound ??= engineAudio();
      sound.resume();
    }
    race();
    return;
  }
  if (a === 'resume') {
    race();
    return;
  }
  if (a === 'camera') {
    hood = !hood;
    return;
  }
  if (a === 'reset') {
    if (count <= 0) recover(car);
    return;
  }
  if (a === 'pause') state = 'pause';
  if (a === 'audio') muted = !muted;
  if (a === 'manual') manual = !manual;
  if (a === 'menu' || a === 'garage') {
    state = a;
    car = driver();
  }
  if (a === 'apply') {
    const field = document.querySelector<HTMLInputElement>('#seed')!;
    field.oninput = () => field.setCustomValidity('');
    const result = parse(field.value);
    if (!result) {
      field.setCustomValidity('Ange underlag 1–4, bindestreck och bokstäver eller siffror.');
      field.reportValidity();
      return;
    }
    seed = result[2]!.toUpperCase();
    id = Number(result[1]) - 1;
    history.replaceState(null, '', '#' + key());
    rebuild();
    return;
  }
  if (a === 'new') {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    seed = fresh();
    rebuild();
    return;
  }
  if (/^s\d$/.test(a)) {
    id = +a[1]!;
    if (location.hash) history.replaceState(null, '', '#' + key());
    rebuild();
    return;
  }
  if (/^p\d$/.test(a)) {
    const p = parts[+a[1]!]!;
    if (setup.credits >= price(p) && setup[p] < 3) {
      setup.credits -= price(p);
      setup[p]++;
      save();
    } else {
      document.querySelector('footer')!.textContent = 'Kör fler sträckor för att tjäna pengar';
      return;
    }
  }
  menu();
}
root.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).dataset.action;
  if (a) action(a);
});
function press(k: string) {
  if (k === 'Escape' && state === 'pause') {
    action('resume');
    return;
  }
  if (state !== 'race') return;
  if (k === 'Escape') action('pause');
  if (k === 'KeyR') action('reset');
  if (k === 'KeyC') action('camera');
  if (manual && (k === 'KeyQ' || k === 'KeyE')) change(car, k === 'KeyQ' ? -1 : 1);
  keys.add(k);
}
addEventListener('keydown', (e) => {
  if (state === 'race' && e.code === 'Space') e.preventDefault();
  if (!e.repeat) press(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  if (state === 'race') action('pause');
});
root.addEventListener('pointerdown', (e) => {
  const target = e.target as HTMLElement,
    k = target.dataset.key;
  if (k) {
    target.setPointerCapture((e as PointerEvent).pointerId);
    press(k);
  }
});
root.addEventListener('lostpointercapture', (e) => keys.delete((e.target as HTMLElement).dataset.key || ''));
let sound: ReturnType<typeof engineAudio> | undefined;
let oldButtons: number[] = [];
function input() {
  const pad = navigator.getGamepads?.()[0];
  const buttons = pad?.buttons.map((b) => b.value) ?? [];
  for (const [i, k] of [
    [9, 'Escape'],
    [4, 'KeyQ'],
    [5, 'KeyE'],
    [3, 'KeyC'],
    [2, 'KeyR'],
  ] as const)
    if (buttons[i] && !oldButtons[i]) press(k);
  oldButtons = buttons;
  const on = (a: string, b: string) => Number(keys.has(a) || keys.has(b));
  const x = pad?.axes[0] ?? 0;
  return {
    turn: clamp(on('ArrowRight', 'KeyD') - on('ArrowLeft', 'KeyA') + (Math.abs(x) > 0.1 ? x : 0), -1, 1),
    gas: on('ArrowUp', 'KeyW') || buttons[7] || 0,
    brake: on('ArrowDown', 'KeyS') || buttons[6] || 0,
    hand: keys.has('Space') || !!buttons[0],
    manual,
  };
}
const driftBonus = () => car.drifts * 50;
function finish() {
  state = 'finish';
  reward =
    500 +
    driftBonus() +
    (medals.find((m) => car.time <= m.time)?.bonus ?? 0) +
    Math.round((route.length / car.time) * 34);
  const best = setup.bests[key()];
  record = !best || car.time < best;
  if (record) setup.bests[key()] = car.time;
  setup.credits += reward;
  save();
  menu();
}
function hud() {
  const slide = document.querySelector<HTMLElement>('#slide')!;
  slide.textContent = car.scrape
    ? 'VÄGKANT'
    : car.boost
      ? 'BOOST +50 kr'
      : car.charge === 1
        ? 'SLÄPP HB!'
        : car.charge
          ? 'SLADD'
          : '';
  slide.style.setProperty('--charge', (car.boost ? car.boost / 1.15 : car.charge) * 100 + '%');
  const target = medals.find((m) => car.time < m.time);
  document.querySelector('#target')!.textContent = target
    ? target.label + '  ' + clock(target.time)
    : 'Ta dig i mål';
  const note = route.notes.find((n) => n.at > car.s - 5);
  document.querySelector('progress')!.value = car.s;
  document.querySelector('#timer')!.textContent = clock(car.time) + ' · ' + Math.ceil(route.length - car.s) + ' m';
  document.querySelector('#note')!.textContent = note
    ? (note.turn > 0 ? 'HÖGER ' : 'VÄNSTER ') +
      note.grade +
      '   ' +
      Math.max(0, Math.round(note.at - car.s)) +
      ' m'
    : 'MÅL';
  document.querySelector('strong')!.textContent =
    count > 0 ? String(Math.ceil(count)) : car.time < 0.65 ? 'KÖR!' : '';
  document.querySelector('#dash')!.innerHTML =
    `<b>${car.gear}</b> ${Math.round(car.speed * 3.6)} <small>km/h</small><i style="width:${Math.min(100, car.rpm / 77)}%"></i>`;
}
let lastState = '';
function frame(now: number) {
  const elapsed = Math.min(0.25, (now - previous) / 1000);
  previous = now;
  const u = input();
  if (state === 'race') {
    buffer += elapsed;
    while (buffer >= dt) {
      buffer -= dt;
      if (count > 0) count -= dt;
      else step(car, route, id, setup, u);
      if (car.s >= route.length) {
        finish();
        break;
      }
    }
    if (state === 'race') hud();
  }
  sound?.update(car, u, id, !muted && state === 'race');
  if (state === 'race' || lastState !== state || view.dirty()) {
    view.draw(car, state === 'menu' || state === 'garage', hood, !!u.brake || u.hand);
    lastState = state;
  }
  requestAnimationFrame(frame);
}
rebuild();
requestAnimationFrame(frame);
