'use strict';

// Electoral votes use 2020 census allocations. Margins are illustrative scenario inputs.
const states = {
  Alabama: [9,-25], Alaska: [3,-12], Arizona: [11,-3], Arkansas: [6,-28],
  California: [54,21], Colorado: [10,11], Connecticut: [7,14], Delaware: [3,14],
  'District of Columbia': [3,80], Florida: [30,-10], Georgia: [16,-2], Hawaii: [4,23],
  Idaho: [4,-31], Illinois: [19,12], Indiana: [11,-19], Iowa: [6,-12],
  Kansas: [6,-15], Kentucky: [8,-26], Louisiana: [8,-20], Maine: [4,6],
  Maryland: [10,28], Massachusetts: [11,26], Michigan: [15,-1], Minnesota: [10,4],
  Mississippi: [6,-20], Missouri: [10,-18], Montana: [4,-19], Nebraska: [5,-20],
  Nevada: [6,-2], 'New Hampshire': [4,3], 'New Jersey': [14,7], 'New Mexico': [5,6],
  'New York': [28,13], 'North Carolina': [16,-3], 'North Dakota': [3,-32],
  Ohio: [17,-10], Oklahoma: [7,-32], Oregon: [8,12], Pennsylvania: [19,-1],
  'Rhode Island': [4,14], 'South Carolina': [9,-17], 'South Dakota': [3,-28],
  Tennessee: [11,-25], Texas: [40,-11], Utah: [6,-22], Vermont: [3,31],
  Virginia: [13,5], Washington: [12,18], 'West Virginia': [4,-40],
  Wisconsin: [10,0], Wyoming: [3,-42],
};
const districtOffsets = { Maine: [9,-9], Nebraska: [9,27,-36] };
const parties = { DEM: 'Democratic', REP: 'Republican' };
const fields = {
  DEM: [
    { name: 'Daniel Bernard', filing: 'https://www.fec.gov/data/candidate/P80010259/' },
    { name: 'Lawrence Isaiah Morris', filing: 'https://docquery.fec.gov/pdf/676/202602099825934676/202602099825934676.pdf' },
  ],
  REP: [
    { name: 'Dan Greaney', filing: 'https://www.fec.gov/data/candidate/P80009384/' },
    { name: 'Phyllis Jager', filing: 'https://www.fec.gov/data/candidate/P80009285/' },
  ],
};
const races = Object.entries(states).map(([name, [electors, margin]]) => ({ name, electors, margin }));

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

let nominationResults;

function runPrimaries() {
  nominationResults = {};
  for (const [party, candidates] of Object.entries(fields)) {
    const momentum = candidates.map(() => variation(7));
    const totals = candidates.map(() => 0);
    for (const race of races) {
      const weights = candidates.map((_, index) => 30 + momentum[index] + variation(18));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      race.primaries ||= {};
      race.primaries[party] = candidates.map((candidate, index) => {
        const share = 100 * weights[index] / total;
        totals[index] += race.electors * share / 100;
        return { ...candidate, share };
      }).sort((a, b) => b.share - a.share);
    }
    nominationResults[party] = candidates.map((candidate, index) => ({
      ...candidate, party, share: 100 * totals[index] / 538,
    })).sort((a, b) => b.share - a.share);
  }
  phase = 'nominees';
}

function runGeneral() {
  swing = variation(10);
  const nominees = [nominationResults.DEM[0], nominationResults.REP[0]];
  for (const race of races) {
    const margin = race.margin + swing + variation(12);
    const share = Math.min(99, Math.max(1, (100 + margin) / 2));
    race.general = nominees.map((candidate, index) => ({
      ...candidate, share: index === 0 ? share : 100 - share,
    })).sort((a, b) => b.share - a.share);
    const districts = districtOffsets[race.name] || [];
    race.democraticElectors = (margin >= 0 ? race.electors - districts.length : 0) +
      districts.filter(offset => margin + offset + variation(5) >= 0).length;
  }
  phase = 'general';
}

function add(parent, tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function showResults(panel, candidates, party, winnerLabel) {
  const list = add(panel, 'ul', '');
  candidates.forEach((candidate, index) => {
    const result = candidate.share === undefined ? '' :
      ' · ' + candidate.share.toFixed(1) + '%' + (index === 0 ? ' · ' + winnerLabel : '');
    const row = add(list, 'li', candidate.name + (candidate.party ? ' (' + candidate.party + ')' : '') + result);
    if (candidate.filing) {
      const link = add(row, 'a', 'FEC filing');
      link.href = candidate.filing;
      link.className = 'filing';
      link.setAttribute('aria-label', candidate.name + ' FEC filing');
    }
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
  get('status').textContent = setup ? 'Explore a sample of candidates with 2028 presidential filings.' :
    isGeneral ? 'All 538 electoral votes allocated. National margin shift: ' +
      (swing >= 0 ? 'D +' : 'R +') + Math.abs(swing).toFixed(1) + ' points.' :
      'The national primary winners advance to the simulated general election.';
  next.textContent = setup ? 'Run primaries' : isGeneral ? 'Rerun general election' : 'Run general election';
  reset.disabled = setup;

  let democraticWins = 0;
  for (const race of races) {
    const winner = race.general?.[0].party;
    if (isGeneral) democraticWins += race.democraticElectors;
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
    const republicanWins = 538 - democraticWins;
    add(score, 'span', nominationResults.DEM[0].name + ' · ' + democraticWins).className = 'dem';
    add(score, 'span', nominationResults.REP[0].name + ' · ' + republicanWins).className = 'rep';
    add(score, 'span', democraticWins === 269 ? '269–269 · No electoral majority' :
      (democraticWins >= 270 ? nominationResults.DEM[0].name : nominationResults.REP[0].name) + ' wins');
  }

  picker.value = selected.name;
  const panel = get('details');
  panel.replaceChildren();
  add(panel, 'h3', isGeneral ? selected.name : 'National primary field');
  if (isGeneral) {
    add(panel, 'h4', 'Statewide results');
    add(panel, 'p', selected.electors + ' electoral votes · ' +
      selected.democraticElectors + ' Democratic / ' + (selected.electors - selected.democraticElectors) + ' Republican');
    showResults(panel, selected.general, null, (selected.name === 'District of Columbia' ? 'District winner' : 'Statewide winner'));
  }
  const primaryPanel = isGeneral ? add(panel, 'details', '') : panel;
  if (isGeneral) add(primaryPanel, 'summary', 'View national primary results');
  for (const [party, name] of Object.entries(parties)) {
    add(primaryPanel, 'h4', name + ' primary');
    showResults(primaryPanel, setup ? fields[party] : nominationResults[party], party, 'Nominated');
  }
  if (!isGeneral) {
    add(panel, 'h4', selected.name + ' · ' + selected.electors + ' electoral votes');
    if (!setup) {
      const local = add(panel, 'details', '');
      add(local, 'summary', 'View state primary results');
      for (const [party, name] of Object.entries(parties)) {
        add(local, 'h4', name + ' primary');
        showResults(local, selected.primaries[party], party, 'Statewide winner');
      }
    }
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
    delete race.democraticElectors;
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
