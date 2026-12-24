import './fonts.css';
import { liveries, grid, position, prize, tickOpponents } from './stage/race';
import './stage/style.css';
import { world } from './stage/world';
import { engineAudio } from './stage/audio';
import {
  targets,
  driver,
  garage,
  repair,
  repairCost,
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
const parse = (str: string) => /^(R?)([1-4])-([a-z0-9-]{1,48})$/i.exec(str.trim());
const code = parse(location.hash.slice(1));
let seed = code?.[3]?.toUpperCase() ?? fresh(),
  id = code ? Number(code[2]) - 1 : Math.floor(Math.random() * 4);
let racing = code ? !!code[1] : Math.random() < 0.5;
let rivals: ReturnType<typeof grid> = [];
const key = () => (racing ? 'R' : '') + (id + 1) + '-' + seed;
const place = () => position(car, rivals);
const placingBonus = () => (racing ? prize(place()) : 0);
let route = stage(seed),
  car = driver(setup.damage),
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
let inspected = 0,
  angle = 0;
function inspect(index: number) {
  inspected = index;
  const d = (index ? rivals[index - 1]! : car).damage;
  const severity = [d.front, d.right, d.rear, d.left];
  angle = Math.max(...severity) ? severity.indexOf(Math.max(...severity)) : 2;
  lastState = '';
}
function inspectionControls() {
  const numbers = ['27', ...rivals.map((_, i) => liveries[i]!.number)];
  const damage = (inspected ? rivals[inspected - 1]! : car).damage;
  const sides = ['Fram', 'Höger', 'Bak', 'Vänster'];
  const values = [damage.front, damage.right, damage.rear, damage.left];
  return `<div class="inspection"><label>Kaross · ${sides[angle]} · ${values[angle] ? 'Skadad' : 'Hel'}</label><div class="row">${numbers.map((n, i) => button('inspect' + i, i ? '#' + n : 'Du', i === inspected)).join('')}${button('rotate', 'Vrid')}</div></div>`;
}
function menu() {
  keys.clear();
  const b = surfaces[id]!,
    best = setup.bests[key()];
  let html = '';
  if (state === 'menu') {
    html = `<small>Specialsträcka &nbsp; / &nbsp; ${(route.length / 1000).toFixed(1)} km</small><h1>${b.place}</h1>
 <div class="row surfaces">${surfaces.map((s, i) => button('s' + i, s.name, i === id)).join('')}</div>
 <div class="row modes">${button('opponents', 'Race · 4 bilar', racing)}${button('solo', 'Tidtagning', !racing)}</div>
 <label for="seed">Bankod · underlag och spelläge</label>
 <div class="row"><input id="seed" maxlength="50" value="${key()}" spellcheck="false">${button('apply', 'Ladda')}${button('new', 'Slumpa')}</div>
 <p>${best ? 'Rekord ' + clock(best) : 'Inget rekord'} &nbsp; · &nbsp; ${racing ? 'Seger +650 kr' : 'Guld ' + clock(medals[0]!.time)}</p>
 <div class="row">${button('manual', manual ? 'Manuell' : 'Automat')}${button('garage', repairCost(setup) ? 'Verkstad · ' + repairCost(setup) + ' kr' : 'Verkstad')}</div>
 <button class="primary" data-action="race">${racing ? 'Starta racet' : 'Starta sträckan'} →</button>
 <p class="tip">Håll handbromsen genom kurvan. Släpp när mätaren är full för en fartboost.</p><p>WASD / pilar kör · Blanksteg handbroms · Q/E växla · C kamera · R bärgning (+5 s) · Esc paus</p>`;
  } else if (state === 'garage') {
    html = `<small>SRT 274 &nbsp; / &nbsp; 4WD</small><h1>Verkstad</h1>
 <div class="row"><span>Kaross · ${['Fram', 'Höger', 'Bak', 'Vänster'][angle]}</span>${button('rotate', 'Vrid')}</div>
 <div class="part service"><div>Skador<label>Front ${Math.round(setup.damage.front * 100)} % · Bak ${Math.round(setup.damage.rear * 100)} % · Sidor ${Math.round((setup.damage.left + setup.damage.right) * 50)} %</label></div>${repairCost(setup) ? button('repair', 'Laga · ' + repairCost(setup) + ' kr') : 'Hel'}</div>
 <p>Skador minskar acceleration, bromskraft och styrförmåga med högst 8 %.</p>
 ${parts.map((p, i) => `<div class="part"><div>${labels[i]} &nbsp; ${setup[p]}/3<label>${['+9 % vridmoment', '+10 % bromskraft', 'Mer grepp utanför vägen'][i]}</label></div>${setup[p] === 3 ? 'Max' : button('p' + i, price(p) + ' kr')}</div>`).join('')}
 <div class="part">Däck ${select('tyres', tyres, setup.tyres)}</div>
 <p>Fritt däckbyte. Rätt däck ger 13 % mer grepp än allround. Fel specialdäck ger 14 % mindre.</p>
 ${button('menu', '← Tillbaka')}`;
  } else if (state === 'pause') {
    html = `<small>${b.place} / ${clock(car.time)}</small><h1>Paus</h1>${inspectionControls()}
 <button class="primary" data-action="resume">Fortsätt</button><div class="row">${button('race', 'Starta om')}${button('menu', 'Avbryt')}</div>`;
  } else if (state === 'finish') {
    const medal = medals.find((m) => car.time <= m.time);
    html = `<small>${racing ? 'Plats ' + place() + ' av 4' : (medal?.label ?? b.name)} · ${record ? 'Nytt rekord' : 'I mål'}</small><h1>${clock(car.time)}</h1>
 <p>Inklusive ${car.penalty} s bärgning · Rekord ${clock(best!)}</p><p>${racing ? (place() === 1 ? 'Seger!' : 'Placering') + ' +' + placingBonus() + ' kr' : medals.map((m) => m.label + ' ' + clock(m.time)).join(' · ')}</p><h2>+ ${reward} kr</h2><p>Medalj +${medal?.bonus ?? 0} kr · ${car.drifts} sladdboostar +${driftBonus()} kr</p><p>Bankod &nbsp; ${key()}</p>${inspectionControls()}
 <button class="primary" data-action="new">Ny sträcka →</button><div class="row">${button('race', 'Kör igen')}${button('garage', repairCost(setup) ? 'Verkstad · ' + repairCost(setup) + ' kr' : 'Verkstad')}</div>`;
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
  rivals = [];
  route = stage(seed);
  medals = targets(route, id);
  view.build(route, id);
  car = driver(setup.damage);
  state = 'menu';
  menu();
}
function race() {
  state = 'race';
  keys.clear();
  previous = performance.now();
  buffer = 0;
  const touch = (k: string, t: string) => `<button data-key="${k}">${t}</button>`;
  root.innerHTML = `<div class="hud"><progress max="${route.length}"></progress><div id="timer"></div>${racing ? '<div id="mirror"></div>' : ''}<div id="note"></div>
 <div class="options">${button('camera', 'C')}${button('reset', 'R')}${button('pause', 'Paus')}</div>
 <div id="target"></div><div id="slide"></div><strong></strong><div id="dash"></div>
 <div class="touch left">${touch('ArrowLeft', '←')}${touch('ArrowRight', '→')}</div><div class="touch right">${manual ? touch('KeyQ', '−') + touch('KeyE', '+') : ''}${touch('Space', 'HB')}${touch('ArrowDown', 'Broms')}${touch('ArrowUp', 'Gas')}</div></div>`;
}
function action(a: string) {
  if (a === 'race') {
    car = driver(setup.damage);
    rivals = racing ? grid() : [];
    if (racing) view.prepareGrid();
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
  if (a === 'repair') {
    if (!repair(setup)) {
      document.querySelector('footer')!.textContent = 'Kör fler sträckor för att ha råd med reparationen';
      return;
    }
    car = driver(setup.damage);
    lastState = '';
    save();
  }
  if (a === 'pause') {
    state = 'pause';
    inspect(0);
  }
  if (a.startsWith('inspect')) inspect(Number(a.at(-1)));
  if (a === 'rotate') {
    angle = (angle + 1) % 4;
    lastState = '';
  }
  if (a === 'audio') muted = !muted;
  if (a === 'manual') manual = !manual;
  if (a === 'menu' || a === 'garage') {
    state = a;
    if (a === 'garage') inspect(0);
    car = driver(setup.damage);
  }
  if (a === 'opponents' || a === 'solo') {
    racing = a === 'opponents';
    if (location.hash) history.replaceState(null, '', '#' + key());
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
    racing = !!result[1];
    seed = result[3]!.toUpperCase();
    id = Number(result[2]) - 1;
    history.replaceState(null, '', '#' + key());
    rebuild();
    return;
  }
  if (a === 'new') {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    racing = !racing;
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
  inspect(0);
  reward =
    500 +
    placingBonus() +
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
    ? car.contact
      ? 'KROCK'
      : 'VÄGKANT'
    : car.boost
      ? 'BOOST +50 kr'
      : car.charge === 1
        ? 'SLÄPP HB!'
        : car.charge
          ? 'SLADD'
          : '';
  slide.style.setProperty('--charge', (car.boost ? car.boost / 1.15 : car.charge) * 100 + '%');
  const target = medals.find((m) => car.time < m.time);
  document.querySelector('#target')!.textContent = racing
    ? 'PLATS ' + place() + ' / 4'
    : target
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
    const damageBefore = repairCost(setup);
    buffer += elapsed;
    while (buffer >= dt) {
      buffer -= dt;
      if (count > 0) count -= dt;
      else {
        step(car, route, id, setup, u);
        if (rivals.length) tickOpponents(car, rivals, route, id);
      }
      if (car.s >= route.length) {
        finish();
        break;
      }
    }
    if (state === 'race') {
      if (repairCost(setup) !== damageBefore) save();
      hud();
    }
  }
  sound?.update(car, u, id, !muted && state === 'race');
  if (state === 'race' || lastState !== state || view.dirty()) {
    const inspection =
      state === 'pause' || state === 'finish' || state === 'garage' ? { index: inspected, angle } : undefined;
    view.draw(car, state !== 'race', hood, !!u.brake || u.hand, rivals, inspection);
    lastState = state;
  }
  requestAnimationFrame(frame);
}
rebuild();
requestAnimationFrame(frame);
