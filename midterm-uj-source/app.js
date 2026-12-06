'use strict';

// Fictional Democratic margin baselines in points for the regular Class III slate.
const baselines = {
  Alabama: -27, Alaska: -11, Arizona: 0, Arkansas: -24, California: 24,
  Colorado: 10, Connecticut: 15, Florida: -10, Georgia: 0, Hawaii: 29,
  Idaho: -30, Illinois: 14, Indiana: -17, Iowa: -11, Kansas: -13,
  Kentucky: -24, Louisiana: -19, Maryland: 24, Missouri: -16, Nevada: 0,
  'New Hampshire': 5, 'New York': 16, 'North Carolina': -2, 'North Dakota': -31,
  Ohio: -9, Oklahoma: -30, Oregon: 12, Pennsylvania: 0, 'South Carolina': -15,
  'South Dakota': -25, Utah: -21, Vermont: 29, Washington: 16, Wisconsin: 0,
};
const parties = { DEM: 'Democratic', REP: 'Republican' };
const firstNames = ['Alex', 'Morgan', 'Jordan', 'Avery', 'Taylor', 'Casey', 'Reese', 'Cameron', 'Drew', 'Quinn', 'Jamie', 'Riley', 'Robin', 'Skyler', 'Rowan', 'Charlie', 'Sam'];
const lastNames = ['Vale', 'Hale', 'Soto', 'Rivera', 'Singh', 'Chen', 'Novak', 'Moss', 'Bennett', 'Reed', 'Brooks', 'Park', 'Jensen', 'Price', 'Patel', 'Ellis', 'Stone'];
const races = Object.keys(baselines).map((name, stateIndex) => ({
  name,
  fields: Object.fromEntries(Object.keys(parties).map((party, partyIndex) => [
    party,
    Array.from({ length: 3 }, (_, index) => {
      const number = stateIndex * 6 + partyIndex * 3 + index;
      return {
        name: firstNames[number % firstNames.length] + ' ' + lastNames[Math.floor(number / firstNames.length)],
        strength: ((number * 13) % 19 - 9) / 2,
      };
    }),
  ])),
}));

const get = id => document.getElementById(id);
const map = get('map');
const picker = get('race');
const next = get('next');
const reset = get('reset');
const paths = new Map();
let phase = 'primary';
let selected = races.find(race => race.name === 'Arizona');
let swing = 0;

function variation(scale) {
  return (Math.random() + Math.random() - 1) * scale;
}

function runPrimaries() {
  for (const race of races) {
    race.primaries = Object.fromEntries(Object.entries(race.fields).map(([party, candidates]) => {
      const votes = candidates.map(candidate => ({ ...candidate, weight: 32 + candidate.strength + variation(16) }));
      const total = votes.reduce((sum, candidate) => sum + candidate.weight, 0);
      const results = votes.map(candidate => ({ ...candidate, share: 100 * candidate.weight / total }));
      return [party, results.sort((a, b) => b.share - a.share)];
    }));
  }
  phase = 'nominees';
}

function runGeneral() {
  swing = variation(9);
  for (const race of races) {
    const democrat = race.primaries.DEM[0];
    const republican = race.primaries.REP[0];
    const margin = baselines[race.name] + swing + variation(12) + democrat.strength - republican.strength;
    const democraticShare = Math.min(99, Math.max(1, (100 + margin) / 2));
    race.general = [
      { ...democrat, party: 'DEM', share: democraticShare },
      { ...republican, party: 'REP', share: 100 - democraticShare },
    ].sort((a, b) => b.share - a.share);
  }
  phase = 'general';
}

function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function showResults(panel, candidates, party) {
  const list = add(panel, 'ul', '');
  candidates.forEach((candidate, index) => {
    const result = candidate.share === undefined ? '' :
      ' · ' + candidate.share.toFixed(1) + '%' + (index === 0 ? (party ? ' · Nominated' : ' · Elected') : '');
    const row = add(list, 'li', candidate.name + (candidate.party ? ' (' + candidate.party + ')' : '') + result);
    row.className = (party || candidate.party) === 'DEM' ? 'dem' : 'rep';
    if (candidate.share !== undefined) {
      const bar = add(row, 'progress', '');
      bar.className = 'bar';
      bar.max = 100;
      bar.value = candidate.share;
      bar.setAttribute('aria-label', candidate.name + ' vote share');
    }
  });
}

function render() {
  const isGeneral = phase === 'general';
  const setup = phase === 'primary';
  get('phase').textContent = setup ? 'Stage 1 of 2' : 'Stage 2 of 2';
  get('stage').textContent = setup ? 'Primaries' : isGeneral ? 'Election night' : 'Nominees are in';
  get('status').textContent = setup ? 'Explore the fictional candidate fields in 34 Senate races.' :
    isGeneral ? 'All 34 races called. National margin shift: ' +
      (swing >= 0 ? 'D +' : 'R +') + Math.abs(swing).toFixed(1) + ' points.' :
      'The primary winners are on the general election ballot. Select a state to see who advanced.';
  next.textContent = setup ? 'Run primaries' : isGeneral ? 'Rerun general election' : 'Run general election';
  reset.disabled = setup;

  let democraticWins = 0;
  for (const race of races) {
    const winner = race.general?.[0].party;
    if (winner === 'DEM') democraticWins++;
    const path = paths.get(race.name);
    if (!path) continue;
    path.setAttribute('class', ['scheduled', winner, selected === race && 'selected'].filter(Boolean).join(' '));
    path.setAttribute('aria-pressed', String(selected === race));
    path.setAttribute('aria-label', race.name + (winner ? ', ' + parties[winner] + ' win' : ''));
  }
  for (const key of document.querySelectorAll('.legend > .dem, .legend > .rep')) key.hidden = !isGeneral;
  const score = get('score');
  score.hidden = !isGeneral;
  score.replaceChildren();
  if (isGeneral) {
    add(score, 'span', democraticWins + ' Democratic').className = 'dem';
    add(score, 'span', (races.length - democraticWins) + ' Republican').className = 'rep';
    add(score, 'span', 'Seats elected');
  }

  picker.value = selected.name;
  const panel = get('details');
  panel.replaceChildren();
  add(panel, 'h3', selected.name);
  if (isGeneral) {
    add(panel, 'h4', 'General election results');
    showResults(panel, selected.general);
  }
  const primaryPanel = isGeneral ? add(panel, 'details', '') : panel;
  if (isGeneral) add(primaryPanel, 'summary', 'View primary results');
  for (const [party, name] of Object.entries(parties)) {
    add(primaryPanel, 'h4', name + ' primary');
    showResults(primaryPanel, setup ? selected.fields[party] : selected.primaries[party], party);
  }
}

function selectRace(race) {
  selected = race;
  render();
}

async function loadMap() {
  const response = await fetch('map.json');
  if (!response.ok) throw new Error('Map request failed');
  const geometry = await response.json();
  for (const state of geometry) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', state.path);
    const race = races.find(item => item.name === state.name);
    if (race) {
      paths.set(state.name, path);
      path.setAttribute('role', 'button');
      path.setAttribute('tabindex', '0');
      path.addEventListener('click', () => selectRace(race));
      path.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectRace(race);
      });
    } else {
      path.setAttribute('aria-hidden', 'true');
    }
    map.append(path);
  }
}

for (const race of races) add(picker, 'option', race.name);
picker.addEventListener('change', () => selectRace(races.find(race => race.name === picker.value)));
next.addEventListener('click', () => {
  if (phase === 'primary') runPrimaries();
  else runGeneral();
  render();
});
reset.addEventListener('click', () => {
  phase = 'primary';
  for (const race of races) {
    delete race.primaries;
    delete race.general;
  }
  render();
});

next.disabled = false;
render();
loadMap().then(render).catch(() => {
  map.hidden = true;
  add(map.parentElement, 'p', 'The map could not load. Use the state menu to explore races.');
});
