const $ = id => document.getElementById(id);
const KEY = 'chatwave-v1';
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const time = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const msg = (text, out, ago = 0, from) => ({ id: uid(), text, out, from, t: Date.now() - ago * 60000, status: 'read' });

function sample() {
  const chat = (name, online, unread, messages, extra = {}) => ({ id: uid(), name, online, unread, messages, ...extra });
  return {
    me: { name: 'Tanmay', about: 'Hey there! I am using ChatWave', photo: '' },
    dark: false, wall: '',
    chats: [
      chat('Aarav Sharma', true, 2, [msg('Did you finish the project?', true, 60), msg('Almost done!', false, 12), msg('Sending it tonight 🚀', false, 10)]),
      chat('Priya Patel', false, 0, [msg('See you in class tomorrow', false, 200), msg('Sure 👍', true, 190)]),
      chat('Rohan Mehta', true, 1, [msg('Cricket on Sunday? 🏏', false, 45)]),
      chat('Sneha Joshi', false, 0, [msg('Thanks for the notes!', false, 1500)]),
      chat('IT Division C', false, 3, [msg('Submission is on Friday', false, 30, 'Priya'), msg('Noted', false, 25, 'Rohan')], { group: true, members: ['Aarav Sharma', 'Priya Patel', 'Rohan Mehta'] })
    ]
  };
}

let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch {}
state ||= sample();
let current = null, view = 'chats';
const typing = new Set();

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { alert('Browser storage is full or blocked, so changes may not be saved.'); }
}
const find = id => state.chats.find(c => c.id === id);
const initials = n => n.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
const avatar = c => `<i class="avatar">${esc(c.group ? '👥' : initials(c.name))}</i>`;

function renderMe() {
  const a = $('myAvatar');
  a.style.backgroundImage = state.me.photo ? `url("${state.me.photo}")` : '';
  a.textContent = state.me.photo ? '' : initials(state.me.name);
  $('myName').textContent = state.me.name;
  document.body.classList.toggle('dark', state.dark);
  $('messages').style.background = state.wall;
}

function row(c, preview, when, extra = '') {
  return `<li class="row ${c.id === current ? 'sel' : ''}" data-id="${c.id}" tabindex="0">${avatar(c)}
    <div class="info"><strong>${esc(c.name)}</strong><p>${esc(preview)}</p></div>
    <div class="meta"><small>${when}</small><br>${extra}</div></li>`;
}

function renderList() {
  const q = $('search').value.trim().toLowerCase();
  const titles = { chats: 'Chats', status: 'Status', communities: 'Communities', settings: 'Settings' };
  $('viewTitle').textContent = titles[view];
  $('search').hidden = view === 'settings';
  let html = '';
  if (view === 'chats') {
    const last = c => c.messages.at(-1);
    html = [...state.chats].sort((a, b) => (last(b)?.t || 0) - (last(a)?.t || 0)).map(c => {
      const hit = q && c.messages.find(m => m.text.toLowerCase().includes(q));
      if (q && !hit && !c.name.toLowerCase().includes(q)) return '';
      const m = hit || last(c);
      return row(c, typing.has(c.id) ? 'typing…' : m?.text || 'No messages yet', m ? time(m.t) : '', c.unread ? `<span class="badge">${c.unread}</span>` : '');
    }).join('');
  } else if (view === 'status') {
    html = state.chats.filter(c => !c.group && c.name.toLowerCase().includes(q))
      .map(c => row(c, c.online ? '🟢 Online' : 'Offline', '')).join('');
  } else if (view === 'communities') {
    html = state.chats.filter(c => c.group && c.name.toLowerCase().includes(q))
      .map(c => row(c, c.members.join(', '), '')).join('');
  } else {
    html = [['profile', '👤 Profile'], ['theme', '🌓 Dark / light mode'], ['wall', '🎨 Chat background'], ['reset', '♻️ Reset demo data']]
      .map(([a, label]) => `<li class="row" data-action="${a}" tabindex="0">${label}</li>`).join('');
  }
  $('list').innerHTML = html || '<li class="row">Nothing found</li>';
}

function renderChat(scroll = true) {
  const c = find(current);
  $('conversation').hidden = !c;
  $('empty').hidden = !!c;
  document.body.classList.toggle('open', !!c);
  if (!c) return;
  $('chatAvatar').textContent = c.group ? '👥' : initials(c.name);
  $('chatName').textContent = c.name;
  $('chatStatus').textContent = typing.has(c.id) ? 'typing…' : c.group ? 'You, ' + c.members.join(', ') : c.online ? 'online' : 'offline';
  const q = $('findInput').value.trim().toLowerCase();
  const ticks = { sent: '✓', delivered: '✓✓', read: '✓✓' };
  $('messages').innerHTML = c.messages.filter(m => m.text.toLowerCase().includes(q)).map(m => `
    <div class="msg ${m.out ? 'out' : ''}">${m.from ? `<b>${esc(m.from)}</b>` : ''}
      ${m.image ? `<img src="${m.image}" alt="">` : ''}${esc(m.text)}
      <footer>${time(m.t)} ${m.out ? `<span class="tick ${m.status}" title="${m.status}">${ticks[m.status]}</span>` : ''}
      <button data-del="${m.id}" title="Delete message">🗑</button></footer></div>`).join('')
    + (typing.has(c.id) ? '<div class="msg typing">typing…</div>' : '');
  if (scroll) $('messages').scrollTop = $('messages').scrollHeight;
}
const render = scroll => { renderList(); renderChat(scroll); };

function openChat(id) {
  current = id;
  find(id).unread = 0;
  $('findInput').value = '';
  $('findInput').hidden = $('emojiPanel').hidden = true;
  save(); render();
}

function send(text, image) {
  const c = find(current);
  if (!c || (!text && !image)) return;
  const m = { ...msg(text, true), image, status: 'sent' };
  c.messages.push(m);
  save(); render();
  if (!c.group && !c.online) return; // offline contacts stay at one tick
  setTimeout(() => { m.status = 'delivered'; save(); render(false); }, 700);
  setTimeout(() => { typing.add(c.id); render(); }, 1400);
  setTimeout(() => {
    typing.delete(c.id);
    if (!find(c.id)) return;
    m.status = 'read';
    const replies = ['Got it 👍', 'Sounds good!', 'Haha 😄', 'Let me check and tell you.', 'Okay, great!'];
    const reply = msg(replies[Math.floor(Math.random() * replies.length)], false, 0, c.group ? c.members[0] : undefined);
    c.messages.push(reply);
    if (current !== c.id) c.unread++;
    save(); render();
  }, 3500);
}

function modal(title, body, onOk, ok = 'Save') {
  const d = $('modal');
  d.innerHTML = `<form method="dialog"><h3>${title}</h3>${body}<div class="actions"><button value="no" formnovalidate>Cancel</button><button value="ok" class="primary">${ok}</button></div></form>`;
  d.returnValue = '';
  d.onclose = () => { if (d.returnValue === 'ok') onOk(d.querySelector('form')); };
  d.showModal();
}

function readImage(file, done) {
  if (!file.type.startsWith('image/') || file.size > 500000) return alert('Choose an image under 500 KB.');
  const r = new FileReader();
  r.onload = () => done(r.result);
  r.readAsDataURL(file);
}

const newChat = () => modal('New chat', '<input name="n" placeholder="Contact name" required pattern=".*\\S.*">', f => {
  const c = { id: uid(), name: f.n.value.trim(), online: true, unread: 0, messages: [] };
  state.chats.push(c); openChat(c.id);
}, 'Start chat');

function newGroup() {
  const people = state.chats.filter(c => !c.group);
  modal('New group', `<input name="n" placeholder="Group name" required pattern=".*\\S.*">` +
    people.map(c => `<label><input type="checkbox" name="m" value="${esc(c.name)}"> ${esc(c.name)}</label>`).join(''), f => {
    const members = [...f.querySelectorAll('[name=m]:checked')].map(x => x.value);
    if (!members.length) return alert('Select at least one member.');
    const c = { id: uid(), name: f.n.value.trim(), group: true, members, unread: 0, messages: [] };
    state.chats.push(c); openChat(c.id);
  }, 'Create group');
}

const profile = () => modal('Profile settings', `
  <label>Name <input name="n" value="${esc(state.me.name)}" required pattern=".*\\S.*"></label>
  <label>About <input name="a" value="${esc(state.me.about)}"></label>
  <label>Photo <input type="file" name="p" accept="image/*"></label>`, f => {
  state.me.name = f.n.value.trim(); state.me.about = f.a.value;
  const done = () => { save(); renderMe(); };
  const file = f.p.files[0];
  done();
  if (file) readImage(file, data => { state.me.photo = data; done(); });
});

const wallpaper = () => modal('Chat background', `<select name="w">
  <option value="">Default</option><option value="#b7d8d0">Mint</option><option value="#c9d6ea">Sky</option>
  <option value="#e8d3d9">Rose</option><option value="linear-gradient(160deg,#075e54,#128c7e)">Deep green</option></select>`,
  f => { state.wall = f.w.value; save(); renderMe(); });

function toggleTheme() { state.dark = !state.dark; save(); renderMe(); }

$('list').onclick = e => {
  const li = e.target.closest('li');
  if (!li) return;
  if (li.dataset.id) return openChat(li.dataset.id);
  ({ profile, theme: toggleTheme, wall: wallpaper, reset: () => {
    if (confirm('Reset all chats and settings?')) { localStorage.removeItem(KEY); location.reload(); }
  } })[li.dataset.action]?.();
};
$('list').onkeydown = e => { if (e.key === 'Enter') e.target.click(); };
document.querySelectorAll('[data-view]').forEach(b => b.onclick = () => {
  view = b.dataset.view;
  document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b));
  renderList();
});
$('composer').onsubmit = e => { // Enter key submits the form
  e.preventDefault();
  send($('msgInput').value.trim());
  $('msgInput').value = '';
  $('emojiPanel').hidden = true;
};
$('emojiPanel').innerHTML = [...'😀😂😊😍😎🤔😢😡👍👏🙏💪🎉🔥✨💯🚀📚'].map(x => `<button type="button">${x}</button>`).join('');
$('emojiPanel').onclick = e => { if (e.target.tagName === 'BUTTON') { $('msgInput').value += e.target.textContent; $('msgInput').focus(); } };
$('emojiBtn').onclick = () => $('emojiPanel').hidden = !$('emojiPanel').hidden;
$('attachBtn').onclick = () => $('fileInput').click();
$('fileInput').onchange = e => {
  const f = e.target.files[0];
  if (!f) return;
  if (f.type.startsWith('image/')) readImage(f, data => send(f.name, data));
  else send('📄 ' + f.name);
  e.target.value = '';
};
$('messages').onclick = e => {
  const id = e.target.dataset.del;
  if (!id || !confirm('Delete this message?')) return;
  const c = find(current);
  c.messages = c.messages.filter(m => m.id !== id);
  save(); render(false);
};
$('clearBtn').onclick = () => {
  if (!confirm('Clear all messages in this chat?')) return;
  find(current).messages = [];
  save(); render();
};
$('findBtn').onclick = () => {
  const f = $('findInput');
  f.hidden = !f.hidden; f.value = ''; f.focus(); renderChat();
};
$('findInput').oninput = () => renderChat(false);
$('search').oninput = renderList;
$('backBtn').onclick = () => { current = null; render(); };
$('newChatBtn').onclick = newChat;
$('newGroupBtn').onclick = newGroup;
$('profileBtn').onclick = profile;
$('wallBtn').onclick = wallpaper;
$('themeBtn').onclick = toggleTheme;

// Simulate contacts going online and offline
setInterval(() => {
  const people = state.chats.filter(c => !c.group);
  const c = people[Math.floor(Math.random() * people.length)];
  if (c) { c.online = !c.online; save(); renderList(); renderChat(false); }
}, 30000);

renderMe();
render();