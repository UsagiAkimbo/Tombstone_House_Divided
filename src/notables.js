// 3.2 Free Play: exceptional individuals (Civ's great people, made to matter in Defilade-style squad combat).
// Cultural buildings make renown, each kind into its own pool: Chapels faith, Gazette Presses the press, Opera Houses the
// arts, Military Lyceums the art of war. When a pool fills, a notable appears; the next one of that pool needs 60% more.
// A notable is appointed to one squad (near a seat or a cultural building) and changes how that squad fights. If the
// squad is wiped out, the notable is lost with it. Effects (fx) are multipliers read by the sim:
//   decay: suppression shaken off faster    supp: suppression taken    mend: hp a man heals each second out of fire
//   sight, spot (fraction of sight that finds hidden men), range, acc, settle (aim settles this many times faster),
//   flank (extra hit chance on flanked men), dig (dig-in speed), shell (damage taken from shells and blasts),
//   killInf (influence for each man the squad kills), aura (m) + auraDecay (friendly squads near shake off suppression
//   faster), inf (influence a second while alive).
export const NOTABLES = {
  chaplain: { pool: 'faith', name: 'Chaplain', icon: 'chapel', fits: ['line', 'elite', 'cav'],
    blurb: 'Steadies the men: they shake off suppression half again as fast, take 20% less of it, and mend out of fire.',
    fx: { decay: 1.5, supp: 0.8, mend: 0.4 } },
  correspondent: { pool: 'press', name: 'War Correspondent', icon: 'gazette', fits: ['cav', 'sharp', 'line'],
    blurb: 'Sees 25% further, finds hidden men at three quarters of sight, and every man the squad kills makes 1 influence.',
    fx: { sight: 1.25, spot: 0.75, killInf: 1 } },
  balladeer: { pool: 'arts', name: 'Balladeer', icon: 'influence', fits: ['line', 'elite', 'healer'],
    blurb: 'Songs carry: your squads within 20 m shake off suppression 30% faster, and the singer makes 0.3 influence a second.',
    fx: { aura: 20, auraDecay: 1.3, inf: 0.3 } },
  tactician: { pool: 'war', name: 'Tactician', icon: 'hq', fits: ['line', 'elite', 'cav'],
    blurb: 'The aim settles twice as fast, 8% straighter fire, and flanked targets are hit 30% more often (12% without).',
    fx: { settle: 2, acc: 1.08, flank: 1.3 } },
  engineer: { pool: 'war', name: 'Engineer', icon: 'dig', fits: ['line', 'elite', 'art'],
    blurb: 'Digs in twice as fast and the men take 15% less from shells and blasts.',
    fx: { dig: 2, shell: 0.85 } },
  deadeye: { pool: 'war', name: 'Deadeye', icon: 'sharp', fits: ['sharp', 'line', 'elite'],
    blurb: '15% more range and 12% straighter fire; best with sharpshooters.',
    fx: { range: 1.15, acc: 1.12 } },
};
export const POOLS = { faith: ['chaplain'], press: ['correspondent'], arts: ['balladeer'], war: ['tactician', 'engineer', 'deadeye'] };
export const POOL_NAME = { faith: 'Faith', press: 'The press', arts: 'The arts', war: 'The art of war' };
export const RENOWN_FIRST = 90, RENOWN_GROW = 1.6, APPOINT_R = 40;
export const renownNeed = (n) => Math.round(RENOWN_FIRST * RENOWN_GROW ** n);
const NONE = {};
export const nfx = (s) => (s && s.nbk && NOTABLES[s.nbk] ? NOTABLES[s.nbk].fx : NONE);

// invented period names; titles by kind
const FIRST = ['Josiah', 'Ezra', 'Silas', 'Amos', 'Caleb', 'Thaddeus', 'Lucius', 'Ambrose', 'Jubal', 'Elias', 'Horace', 'Cyrus', 'Absalom', 'Rufus',
  'Philo', 'Gideon', 'Augustin', 'Isham', 'Lemuel', 'Octavius', 'Wiley', 'Tobias', 'Benoni', 'Felix', 'Hiram', 'Zebulon', 'Leland', 'Matthias',
  'Clementine', 'Adelaide', 'Eudora', 'Harriet', 'Lavinia', 'Cordelia', 'Philomena', 'Rosalind', 'Henrietta', 'Theodosia', 'Euphemia', 'Louisa'];
const LAST = ['Pell', 'Garrick', 'Mabry', 'Thibodeaux', 'Faircloth', 'Ransom', 'Pettigrew', 'Lockhart', 'Beauregard', 'Hollis', 'Vance', 'Sumrall',
  'Dabney', 'Crenshaw', 'Ashby', 'Blount', 'Tolliver', 'Pruitt', 'Delacroix', 'Hartwell', 'Moberly', 'Quarles', 'Rutledge', 'Satterfield',
  'Wainwright', 'Yancey', 'Calloway', 'Duplantier', 'Fontenot', 'Greer', 'Haskins', 'Kincaid', 'Lightfoot', 'Merriweather', 'Nunnally', 'Oglesby'];
const TITLE = { chaplain: ['Rev.', 'Father', 'Brother', 'Parson'], correspondent: [''], balladeer: [''], tactician: ['Maj.', 'Col.', 'Capt.'], engineer: ['Lt.', 'Capt.', 'Maj.'], deadeye: ['Sgt.', 'Cpl.', ''] };
const FEMALE = new Set(['Clementine', 'Adelaide', 'Eudora', 'Harriet', 'Lavinia', 'Cordelia', 'Philomena', 'Rosalind', 'Henrietta', 'Theodosia', 'Euphemia', 'Louisa']);
export function notableName(kind, R) {
  const pick = (a) => a[Math.floor(R() * a.length) % a.length];
  let first = pick(FIRST);
  const t = pick(TITLE[kind]);
  if (FEMALE.has(first) && (kind === 'chaplain' || kind === 'tactician' || kind === 'engineer' || (kind === 'deadeye' && t))) first = pick(FIRST.slice(0, 28)); // period ranks and pulpits
  return `${t ? t + ' ' : ''}${first} ${pick(LAST)}`;
}
// which squad suits a notable best (AI and the appoint list order): fitting role first, then the strongest squad
export function fitScore(kind, s) {
  const f = NOTABLES[kind].fits, i = f.indexOf(s.role);
  return (i < 0 ? 0 : 10 - i * 2) + s.m.length * 0.2 + (s.vet || 0) * 0.5;
}
