
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';

import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

import {
  getFirestore,
  doc,
  getDoc,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

import { firebaseConfig } from './firebase-config.js';

const fb = initializeApp(firebaseConfig);
const auth = getAuth(fb);
const db = getFirestore(fb);
const $ = id => document.getElementById(id);

const users = {
  admin: 'Mukesh Kumar Pandey',
  gaurav: 'Gaurav Kumar',
  prem: 'Prem Shanker Prashad Singh',
  gauri: 'Gauri Shanker Prashad Singh'
};

// Admin का पुराना Firebase Authentication Email सुरक्षित रखा गया है।
const emailFor = username => {
  if (username === 'admin') {
    return 'mukesh.admin@login.kishanfarmingpgm.app';
  }
  return username + '@login.kishanfarmingpgm.app';
};

function usernameFromEmail(email) {
  if (email === 'mukesh.admin@login.kishanfarmingpgm.app') {
    return 'admin';
  }
  return (email || '').split('@')[0];
}

let current = null;
let profile = null;
let transactions = [];
let birdRows = [];

const money = n =>
  '₹' + Number(n || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  });

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

function msg(id, s, ok = false) {
  $(id).textContent = s;
  $(id).className = 'small ' + (ok ? 'ok' : 'err');
}

function setToday(id) {
  $(id).value = new Date().toISOString().slice(0, 10);
}

['date', 'salaryDate', 'birdDate', 'feedDate', 'mortDate']
  .forEach(setToday);

// LOGIN
$('loginBtn').onclick = async () => {
  const u = $('username').value.trim().toLowerCase();
  const p = $('password').value;

  if (!users[u] || !p) {
    msg('loginMsg', 'Username या Password जाँचें।');
    return;
  }

  try {
    await signInWithEmailAndPassword(auth, emailFor(u), p);
  } catch (e) {
    console.error(e);
    msg('loginMsg', 'Login नहीं हुआ। Username और Password जाँचें।');
  }
};

// LOGOUT
$('logoutBtn').onclick = () => signOut(auth);

// TABS
document.querySelectorAll('.tabs button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('.tabs button')
      .forEach(x => x.classList.toggle('active', x === b));

    document.querySelectorAll('.tab')
      .forEach(x => x.classList.toggle('hidden', x.id !== b.dataset.tab));
  };
});

// AUTHENTICATION AND PROFILE CHECK
onAuthStateChanged(auth, async user => {
  current = user;

  if (!user) {
    profile = null;
    $('login').classList.remove('hidden');
    $('app').classList.add('hidden');
    return;
  }

  try {
    const username = usernameFromEmail(user.email);

    if (!users[username]) {
      throw Error('यह Username अधिकृत नहीं है।');
    }

    const snap = await getDoc(doc(db, 'users', user.uid));

    if (!snap.exists()) {
      throw Error('इस Firebase UID का users profile नहीं मिला।');
    }

    profile = snap.data();

    if (!profile.name || profile.name !== users[username]) {
      throw Error('Firebase profile का नाम सही नहीं है।');
    }

    if (
      !profile.username ||
      profile.username.toLowerCase() !== username
    ) {
      throw Error('Firestore Username और Login Username मेल नहीं खाते।');
    }

    if (username === 'admin' && profile.role !== 'admin') {
      throw Error('Admin की भूमिका Firestore में सही नहीं है।');
    }

    if (username !== 'admin' && profile.role !== 'partner') {
      throw Error('इस अकाउंट को Partner access नहीं मिला।');
    }

    $('login').classList.add('hidden');
    $('app').classList.remove('hidden');

    $('welcome').textContent = profile.name;
    $('role').textContent =
      profile.role === 'admin' ? 'Administrator' : 'Partner';

    $('partner').value = username;
    $('partner').disabled = profile.role !== 'admin';

    await refresh();

  } catch (e) {
    console.error(e);
    await signOut(auth);
    msg('loginMsg', e.message || 'Profile जाँच में समस्या आई।');
  }
});

// ADD RECORD
async function addRecord(name, data, msgId) {
  try {
    await addDoc(collection(db, name), {
      ...data,
      createdBy: current.uid,
      createdByName: profile.name,
      createdAt: serverTimestamp()
    });

    msg(msgId, 'रिकॉर्ड सुरक्षित हो गया।', true);
    await refresh();
    return true;

  } catch (e) {
    console.error(e);
    msg(msgId, 'Save नहीं हुआ: ' + e.message);
    return false;
  }
}

// ACCOUNTS
$('saveEntry').onclick = async () => {
  const amount = Number($('amount').value);

  if (!(amount > 0)) {
    msg('entryMsg', 'सही राशि डालें।');
    return;
  }

  const ok = await addRecord('transactions', {
    type: $('type').value,
    amount,
    category: $('category').value,
    date: $('date').value,
    partner: $('partner').value,
    method: $('method').value,
    notes: $('notes').value
  }, 'entryMsg');

  if (ok) {
    $('amount').value = '';
    $('notes').value = '';
  }
};

// STAFF SALARY
$('saveSalary').onclick = async () => {
  const amount = Number($('salaryAmount').value);
  const name = $('staffName').value.trim();

  if (!name || !(amount > 0)) {
    msg('salaryMsg', 'Staff का नाम और सही Salary Amount भरें।');
    return;
  }

  const ok = await addRecord('staffPayments', {
    staffName: name,
    amount,
    date: $('salaryDate').value,
    month: $('salaryMonth').value,
    status: $('salaryStatus').value,
    notes: $('salaryNote').value
  }, 'salaryMsg');

  if (ok) {
    $('salaryAmount').value = '';
    $('salaryNote').value = '';
  }
};

// BIRD STOCK
$('saveBird').onclick = async () => {
  const quantity = Number($('birdQty').value);

  if (!(quantity > 0)) {
    msg('birdMsg', 'Quantity डालें।');
    return;
  }

  const ok = await addRecord('birdStock', {
    birdType: $('birdType').value,
    movement: $('birdMove').value,
    quantity,
    date: $('birdDate').value,
    notes: $('birdNote').value
  }, 'birdMsg');

  if (ok) {
    $('birdQty').value = '';
    $('birdNote').value = '';
  }
};

// FEED STOCK
$('saveFeed').onclick = async () => {
  const quantity = Number($('feedQty').value);
  const type = $('feedType').value.trim();

  if (!type || !(quantity > 0)) {
    msg('feedMsg', 'Feed Type और सही Quantity भरें।');
    return;
  }

  const ok = await addRecord('feedStock', {
    feedType: type,
    movement: $('feedMove').value,
    quantity,
    date: $('feedDate').value,
    notes: $('feedNote').value
  }, 'feedMsg');

  if (ok) {
    $('feedQty').value = '';
    $('feedNote').value = '';
  }
};

// MORTALITY
$('saveMort').onclick = async () => {
  const quantity = Number($('mortQty').value);

  if (!(quantity > 0)) {
    msg('mortMsg', 'Quantity डालें।');
    return;
  }

  const ok = await addRecord('mortality', {
    birdType: $('mortType').value,
    quantity,
    date: $('mortDate').value,
    reason: $('mortReason').value
  }, 'mortMsg');

  if (ok) {
    $('mortQty').value = '';
    $('mortReason').value = '';
  }
};

// CHANGE PASSWORD
$('changePass').onclick = async () => {
  const old = $('oldPass').value;
  const nw = $('newPass').value;

  if (nw.length < 8) {
    msg('passMsg', 'नया Password कम से कम 8 अक्षर का रखें।');
    return;
  }

  try {
    const cred = EmailAuthProvider.credential(current.email, old);

    await reauthenticateWithCredential(current, cred);
    await updatePassword(current, nw);

    $('oldPass').value = '';
    $('newPass').value = '';

    msg('passMsg', 'Password बदल गया।', true);

  } catch (e) {
    console.error(e);
    msg('passMsg', 'Password नहीं बदला। Current Password जाँचें।');
  }
};

// READ RECORDS
async function readRows(col) {
  const snap = await getDocs(
    query(collection(db, col), orderBy('createdAt', 'desc'))
  );

  return snap.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}

function rowsHTML(rows, render, empty = 'अभी कोई रिकॉर्ड नहीं है।') {
  return rows.length
    ? rows.map(render).join('')
    : `<p class="muted">${empty}</p>`;
}

// REFRESH DASHBOARD
async function refresh() {
  transactions = await readRows('transactions');

  let inc = 0;
  let exp = 0;

  transactions.forEach(x => {
    if (x.type === 'income' || x.type === 'investment') {
      inc += Number(x.amount || 0);
    }

    if (x.type === 'expense') {
      exp += Number(x.amount || 0);
    }
  });

  $('incomeTotal').textContent = money(inc);
  $('expenseTotal').textContent = money(exp);
  $('balanceTotal').textContent = money(inc - exp);
  $('recordCount').textContent = transactions.length;

  $('recordList').innerHTML = rowsHTML(
    transactions,
    x => `
      <div class="row record">
        <div>
          <b>${esc(x.category)}</b>
          <div class="muted">${esc(x.date)} • ${esc(x.partner)}</div>
        </div>
        <b>${x.type === 'expense' ? '−' : '+'}${money(x.amount)}</b>
      </div>
    `
  );

  $('recentTransactions').innerHTML = rowsHTML(
    transactions.slice(0, 5),
    x => `
      <div class="row">
        <span>${esc(x.category)}
          <small class="muted"> • ${esc(x.date)}</small>
        </span>
        <b>${money(x.amount)}</b>
      </div>
    `
  );

  birdRows = await readRows('birdStock');

  let birds = 0;

  birdRows.forEach(x => {
    birds += (x.movement === 'in' ? 1 : -1) * Number(x.quantity || 0);
  });

  $('birdTotal').textContent = birds;

  $('birdList').innerHTML = rowsHTML(
    birdRows,
    x => `
      <div class="row">
        <span>${esc(x.birdType)}
          <small class="muted"> • ${esc(x.date || '')}</small>
        </span>
        <b>${x.movement === 'in' ? '+' : '−'}${x.quantity}</b>
      </div>
    `
  );

  const [salaries, feeds, morts] = await Promise.all([
    readRows('staffPayments'),
    readRows('feedStock'),
    readRows('mortality')
  ]);

  $('salaryList').innerHTML = rowsHTML(
    salaries,
    x => `
      <div class="row">
        <span>${esc(x.staffName)}
          <small class="muted"> • ${esc(x.month || x.date)} • ${esc(x.status)}</small>
        </span>
        <b>${money(x.amount)}</b>
      </div>
    `
  );

  $('feedList').innerHTML = rowsHTML(
    feeds,
    x => `
      <div class="row">
        <span>${esc(x.feedType)}
          <small class="muted"> • ${esc(x.date)}</small>
        </span>
        <b>${x.movement === 'in' ? '+' : '−'}${x.quantity} kg</b>
      </div>
    `
  );

  $('mortList').innerHTML = rowsHTML(
    morts,
    x => `
      <div class="row">
        <span>${esc(x.birdType)}
          <small class="muted"> • ${esc(x.date)} • ${esc(x.reason || '')}</small>
        </span>
        <b>${x.quantity}</b>
      </div>
    `
  );

  const activities = [
    ...salaries.map(x => ({...x, kind: 'Staff Salary'})),
    ...feeds.map(x => ({...x, kind: 'Feed Stock'})),
    ...morts.map(x => ({...x, kind: 'Mortality'})),
    ...birdRows.map(x => ({...x, kind: 'Bird Stock'}))
  ];

  $('recentActivities').innerHTML = rowsHTML(
    activities.slice(0, 8),
    x => `
      <div class="row">
        <span>${esc(x.kind)}
          <small class="muted"> • ${esc(x.date || '')}</small>
        </span>
        <b>${esc(x.staffName || x.feedType || x.birdType || 'Record')}</b>
      </div>
    `
  );

  $('partnerList').innerHTML = Object.entries(users).map(([u, n]) => {
    const total = transactions
      .filter(x => x.partner === u && x.type === 'investment')
      .reduce((a, x) => a + Number(x.amount || 0), 0);

    return `
      <div class="row">
        <b>${esc(n)}</b>
        <span>${money(total)}</span>
      </div>
    `;
  }).join('');
}
