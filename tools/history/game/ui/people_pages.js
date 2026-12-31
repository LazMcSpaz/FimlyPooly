// Who's-who cards and story pages (Laz, Dec 2026: what matters first, one button, the rest behind a tap).
const REL_BIG = { friend: ['Friend', 'f'], friendly: ['Friendly', 'f'], neutral: ['Neither friend nor enemy', 'n'], wary: ['Wary of you', 'w'], enemy: ['Enemy', 'e'] };
const factRow = (i, b, s) => `${ic(i, 24)}<div><b>${b}</b>${s ? `<span>${s}</span>` : ''}</div>`;
const facts = a => { a = a.filter(Boolean); return a.length ? `<div class="facts">${a.join('')}</div>` : ''; };
const fold = (t, s, body) => body ? `<details class="fold"><summary><div><b>${t}</b>${s ? `<span>${s}</span>` : ''}</div></summary><div class="open">${body}</div></details>` : '';
const away = (days, at) => at ? 'You are there now' : days == null ? '' : days < 1 ? 'Less than a day away' : `About ${dd(Math.round(days))} away`;
const firstBits = (s, n) => (String(s || '').match(/[^.!?]+[.!?]+["”]?\s*/g) || [String(s || '')]).slice(0, n).join('').trim();
const CARDS = [];   /* the cards opened one from another, so Back leads to the one before */

function relWhy(c) { const j = c.jobs, good = [...c.deals].reverse().find(d => d.kind === 'good'), bad = [...c.deals].reverse().find(d => d.kind === 'bad');
  const jobs = j ? `${j.n} job${j.n === 1 ? '' : 's'} for ${c.kind === 'person' ? 'their house' : 'them'}, ${j.paid >= j.promised - 1 ? 'always paid in full' : `and ${money(j.promised - j.paid)} of the pay never came`}.` : '';
  if (['wary', 'enemy'].includes(c.rel) && bad) return lx(bad.text);
  return jobs || (good ? lx(good.text) : bad ? lx(bad.text) : c.deals.length ? 'Your paths have crossed, no more.' : 'You have had no dealings with them.'); }
const tellStory = x => x.state !== 'live' ? '' : x.job ? x.job.title : x.held ? 'Finish the contract you hold' : x.meet ? (x.meet.line ? cap1(x.now) : `Talk to ${x.meet.who.split(' of ')[0]}`) : x.letter ? 'Answer a letter' : 'Nothing to do yet';

function personCard(c) { const his = c.view.sex === 'F' ? 'her' : 'him'; const S = (g.view().stories || []).filter(x => c.stories.includes(x.id));
  const R0 = c.died ? [`Died in ${c.died}`, 'n'] : c.outlaw ? ['An outlaw', 'e'] : c.rel ? REL_BIG[c.rel] : null;
  const canGo = S.length && $('#modal').style.display !== 'block' && !FX.busy && g.view().state === 'camp';
  return `<div class="pn"><div class="whohead">${face(c.view, 84)}<div><h2>${esc(cap1(c.name))}</h2><p>${lx(c.role)}</p><p class="dim small">${esc(c.people)}${c.died ? '' : `, ${c.age}`}</p></div></div>
    ${R0 ? `<div class="stand ${R0[1]}"><b>${R0[0]}</b><span>${relWhy(c)}</span></div>` : ''}
    ${facts([...S.slice(0, 2).map(x => factRow('chronicle', 'In a story with you', esc(x.title))), c.place && factRow('map', `Last heard of in ${lx(c.place)}`, away(c.days, c.at))])}
    ${canGo ? `<button class="go" style="width:100%" data-whostory="${S[0].id}">Open the story</button>` : ''}
    ${fold(`Your history with ${his}`, `${c.deals.length} thing${c.deals.length === 1 ? '' : 's'} between you`, c.deals.map(dealP).join(''))}
    ${fold(`More about ${his}`, [c.traits.length && 'nature', c.fam.length && 'family', c.known && c.known.length && 'known for'].filter(Boolean).join(', '), [c.traits.length && `<p>${esc(cap1(c.traits.join(', ')))}.</p>`, ...c.fam.map(l => `<p>${lx(l)}</p>`), ...(c.known || []).map(l => `<p>${lx(l)}</p>`)].filter(Boolean).join(''))}</div>`; }
const dealP = d => `<p class="${d.kind === 'bad' ? 'bad' : ''}"><span class="when">${esc(d.when)}</span>${lx(d.text)}</p>`;
function otherCard(c) { const R0 = c.rel && REL_BIG[c.rel]; const S = (g.view().stories || []).filter(x => c.stories.includes(x.id));
  return `<div class="pn"><div class="whohead">${c.fac && c.kind !== 'guild' ? crest(c.fac, 48) : ''}<div><h2>${esc(cap1(c.name))}</h2>${c.lines.slice(0, 1).map(l => `<p>${lx(l)}</p>`).join('')}</div></div>
    ${R0 ? `<div class="stand ${R0[1]}"><b>${R0[0]}</b><span>${c.kind === 'place' ? `${lx(cap1(c.fac))}. ` : ''}${relWhy(c)}</span></div>` : ''}
    ${c.lines.slice(1).map(l => `<p>${lx(l)}</p>`).join('')}${c.why.filter(l => !/^\d+ jobs? for them/.test(l)).map(l => `<p>${lx(l)}</p>`).join('')}
    ${facts([...S.slice(0, 2).map(x => factRow('chronicle', 'In a story with you', esc(x.title))), c.kind === 'place' && factRow('map', away(c.days, c.at) || 'Somewhere on the island')])}
    ${fold('Your history', `${c.deals.length} thing${c.deals.length === 1 ? '' : 's'} in your news`, c.deals.map(dealP).join(''))}</div>`; }
const wordCard = w => `<div class="pn nolink"><h2>${esc(w[0])}</h2><p class="dim small" style="margin:2px 0 8px">${esc(w[1])}</p><p class="wordp">${esc(w[2])}</p></div>`;

function showCard() { let box = document.getElementById('whobox'); const top = CARDS[CARDS.length - 1]; if (!box) { box = document.createElement('div'); box.id = 'whobox'; document.body.appendChild(box); }
  if (!top) { box.style.display = 'none'; return; }
  let h; if (top.word) h = wordCard(WORDBY.get(top.word.toLowerCase())); else { const c = canonDeep(g.who(top.name)); h = c.kind === 'person' ? personCard(c) : otherCard(c); }
  box.innerHTML = `<div class="whoin"><button data-whoclose="1">${ic('back', 24)}<span>${CARDS.length > 1 ? 'Back' : 'Close'}</span></button>${h}</div>`; box.style.display = 'block'; box.scrollTop = 0; linkWords(box); }
function whoCard(name) { if (!g || !g.who(name)) return; if (!CARDS.length || CARDS[CARDS.length - 1].name !== name) CARDS.push({ name }); showCard(); }
document.addEventListener('click', e => { const t = e.target.closest('.ent'); if (t) { e.preventDefault(); e.stopPropagation(); if (t.dataset.word) { CARDS.push({ word: t.dataset.word }); showCard(); } else whoCard(t.dataset.ent); return; }
  if (e.target.closest('[data-whoclose]')) { CARDS.pop(); showCard(); return; } if (e.target.id === 'whobox') { CARDS.length = 0; showCard(); return; }
  const s = e.target.closest('[data-whostory]'); if (s) { e.stopPropagation(); CARDS.length = 0; showCard(); tab = 'house'; stack.house = [['stories', ''], ['story', s.dataset.whostory]]; render(); $('#view').scrollTop = 0; } }, true);

// ---- stories
const jobAway = I => { if (!I || I.x == null) return null; try { const p = g.plan(I.x, I.y); return p && !p.none && !p.water ? p.days || 0 : null; } catch (e) { return null; } };
SCREENS.stories = v => { const L = v.stories || []; if (!L.length) return null; const live = L.filter(x => x.state === 'live'), past = L.filter(x => x.state !== 'live');
  const rank = x => x.meet && x.meet.here || x.letter ? 0 : x.held ? 1 : x.job || x.meet ? 2 : 3;
  const card = x => { const I = g.storyInfo(x.id), who = I && (I.cast.find(c => x.meet && c.name === x.meet.who) || I.cast.find(c => c.role === 'Hired you') || I.cast[0]), k = rank(x), wait = k === 3, d = x.job ? jobAway(I) : null;
    const line = wait ? 'You will hear when there is more.' : [x.meet ? (x.meet.here ? 'Here with you.' : `In ${esc(x.meet.place)}.`) : x.letter ? 'Waiting under Letters.' : d != null ? (d < 1 ? 'Close by.' : `${cap1(dd(d))}' march.`.replace("day' ", "day's ")) : '', x.left != null && !x.held ? `${dd(x.left)} left.` : ''].filter(Boolean).join(' ');
    return `<button class="scard" ${goBtn('story', x.id)}><div class="top">${who ? face(who.view, 56) : ic('chronicle', 32)}<div><span class="tagx ${k === 0 ? 'now' : wait ? 'wait' : 'soon'}">${k === 0 ? 'Now' : x.held ? 'Your contract' : x.job ? 'Job to take' : wait ? 'Waiting' : 'Someone to see'}</span><div class="do">${esc(tellStory(x))}</div></div></div><div class="ln">${line}</div><div class="nm">${esc(x.title)}</div></button>`; };
  return { title: 'Stories', body: `<div class="pn">${live.length ? live.sort((a, b) => rank(a) - rank(b)).map(card).join('') : '<p class="dim">No story is under way. Stories come once you have worked for two of the people in them.</p>'}
    ${fold('Finished', `${past.length} stor${past.length === 1 ? 'y' : 'ies'}`, past.map(x => `<div class="li" ${goBtn('story', x.id)} style="cursor:pointer"><div class="t" style="white-space:normal"><b>${esc(x.title)}</b><span class="${x.state === 'done' ? 'good' : 'bad'}">${x.state === 'done' ? 'seen through' : 'not seen through'}</span></div></div>`).join(''))}</div>` }; };
SCREENS.story = (v, id) => { const x = (v.stories || []).find(q => String(q.id) === String(id)); if (!x) return null; const I = canonDeep(g.storyInfo(x.id)), live = x.state === 'live';
  const chip = (i, t) => `<div>${ic(i, 24)}<span>${t}</span></div>`, d = x.job ? jobAway(I) : null, mc = x.meet && I.cast.find(c => c.name === x.meet.who), said = [...x.log].reverse().find(k => /^You chose/.test(k.text)), left = live && x.left != null && !x.held && (x.job || x.meet) ? chip('rest', `${dd(x.left)} left`) : '';
  const chips = x.job ? left + (d != null ? chip('map', d < 1 ? 'close by' : `${dd(d)} away`) : '') + (x.job.pay ? chip('coin', money(x.job.pay)) : '') + chip('sword', `${cap1(esc(x.job.risk))} fight`) : left + (x.meet ? chip('map', x.meet.here ? 'here with you' : `in ${esc(x.meet.place)}`) : '');
  const why = !live ? (x.state === 'done' ? 'You saw this one through.' : 'This one ended without you.') : x.job ? firstBits(x.job.desc, 2) : x.held ? 'You have taken this work. The map shows the way.' : x.meet ? (x.meet.line || `${x.meet.who} wants to speak with you.`) : x.letter ? 'A letter waits for your answer.' : 'Carry on with other work. You will hear of it wherever you are.';
  const btn = !live ? '' : x.job ? `<button class="go" data-take="${x.job.id}" ${v.job ? 'disabled' : ''}>${v.job ? 'You hold a contract already' : 'Take the job'}</button>` : x.meet ? `<button class="go" data-smeet="${x.id}" ${x.meet.here ? '' : 'disabled'}>${x.meet.here ? (x.meet.line ? 'See to it' : 'Go and talk') : `Go to ${esc(x.meet.place)} first`}</button>` : x.letter ? `<button class="go" ${goBtn('letters', '')}>Open your letters</button>` : '';
  const hang = x.job && (I.emp || I.against) ? `<div class="sec"><h3>What it changes</h3><div class="hang">${I.emp ? `<i class="good">+</i><div>Do it: ${lx(I.emp)} will trust you more.</div>` : ''}${I.against ? `<i class="bad">−</i><div>Do it: ${lx(I.against)} will hold it against you.</div>` : ''}<i class="bad">−</i><div>Let it pass: the story goes on without you.</div></div></div>` : '';
  const who = c => `<button class="li" data-whoname="${esc(c.name)}" style="width:100%;text-align:left">${face(c.view, 40)}<div class="t" style="white-space:normal"><b>${esc(c.name)}</b><span style="white-space:normal">${c.died ? `Died in ${c.died}.` : [c.role && `${c.role}.`, c.rules ? `Rules ${esc(c.rules)}.` : '', c.place ? `${esc(c.place)}${c.days >= 1 ? `, about ${dd(c.days)} away` : ''}.` : ''].filter(Boolean).join(' ')}</span></div><span class="chev">›</span></button>`;
  return { title: 'Story', body: `<div class="pn">${live ? `<p class="nm3">${esc(x.title)}</p><div class="big3">${esc(tellStory(x))}</div>` : `<div class="big3">${esc(x.title)}</div>`}${chips && live ? `<div class="pchips">${chips}</div>` : ''}<p class="p3">${lx(why)}${x.job && said ? ` ${lx(said.text)}` : ''}</p>${btn ? `<div class="btns">${btn}</div>` : ''}${hang}<div style="height:8px"></div>
    ${fold('Who is in it', I.cast.map(c => esc(c.name.split(' ')[0])).join(', '), I.cast.map(who).join(''))}${fold('What you know', `${x.known.length} thing${x.known.length === 1 ? '' : 's'} learned`, x.known.map(k => `<p>${lx(k)}</p>`).join(''))}${fold('The story so far', x.log.length ? `from ${esc(x.log[0].when.replace(/, \d+:\d+$/, ''))}` : '', x.log.map(k => `<p><span class="when">${esc(k.when)}</span>${lx(k.text)}</p>`).join(''))}</div>` }; };
document.addEventListener('click', e => { const t = e.target.closest('[data-whoname]'); if (t) { e.stopPropagation(); whoCard(t.dataset.whoname); } }, true);
