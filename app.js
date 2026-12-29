import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  EmailAuthProvider, reauthenticateWithCredential, updatePassword
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {
  getFirestore, doc, getDoc, collection, addDoc, getDocs,
  query, orderBy, serverTimestamp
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
const ADMIN_EMAIL = 'mukesh.admin@login.kishanfarmingpgm.app';
const emailFor = username => username === 'admin'
  ? ADMIN_EMAIL : `${username}@login.kishanfarmingpgm.app`;

function usernameFromEmail(email) {
  if (email === ADMIN_EMAIL) return 'admin';
  return (email || '').split('@')[0];
}

let current = null;
let profile = null;
let transactions = [];
let birdRows = [];

const money = n => '₹' + Number(n || 0).toLocaleString('en-IN', {
  maximumFractionDigits: 2
});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[c]));

function msg(id, value, ok = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = value;
  el.className = 'small ' + (ok ? 'ok' : 'err');
}
function setToday(id) {
  if ($(id)) $(id).value = new Date().toISOString().slice(0, 10);
}
['date','salaryDate','birdDate','feedDate','mortDate'].forEach(setToday);

function addAdminLoginButton() {
  if ($('adminLoginToggle')) return;
  const topRow = $('welcome')?.closest('.row');
  if (!topRow) return;
  const button = document.createElement('button');
  button.id = 'adminLoginToggle';
  button.className = 'secondary';
  button.textContent = 'Admin Login';
  button.style.marginRight = '8px';
  button.onclick = () => {
    $('login').classList.toggle('hidden');
    if (!$('login').classList.contains('hidden')) {
      $('loginMsg').textContent = '';
      $('username').focus();
    }
  };
  const logout = $('logoutBtn');
  topRow.insertBefore(button, logout);
}

function setPublicReadOnly() {
  $('login').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('welcome').textContent = 'KISHAN FARMING PGM';
  $('role').textContent = 'Public Viewer • केवल देखने की अनुमति';
  $('logoutBtn').classList.add('hidden');
  addAdminLoginButton();

  const writeSections = ['accounts','staff','birds','feed','mortality','security'];
  for (const id of writeSections) {
    const section = $(id);
    if (!section) continue;
    section.querySelectorAll('label,input,select,textarea,button').forEach(el => {
      el.classList.add('hidden');
    });
  }
  const securityTab = document.querySelector('.tabs button[data-tab="security"]');
  if (securityTab) securityTab.classList.add('hidden');
  if ($('security')) $('security').classList.add('hidden');

  let notice = $('publicReadNotice');
  if (!notice) {
    notice = document.createElement('div');
    notice.id = 'publicReadNotice';
    notice.className = 'notice';
    notice.textContent = 'यह सार्वजनिक Read-Only View है। केवल Admin रिकॉर्ड जोड़ सकता है। इस वेबसाइट पर दिखने वाला हिसाब इंटरनेट पर कोई भी देख सकता है।';
    $('app').prepend(notice);
  }
}

function setAdminMode(userProfile) {
  $('login').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('welcome').textContent = userProfile.name;
  $('role').textContent = 'Administrator';
  $('logoutBtn').classList.remove('hidden');
  $('adminLoginToggle')?.classList.add('hidden');
  $('publicReadNotice')?.classList.add('hidden');

  const writeSections = ['accounts','staff','birds','feed','mortality','security'];
  for (const id of writeSections) {
    const section = $(id);
    if (!section) continue;
    section.querySelectorAll('label,input,select,textarea,button').forEach(el => {
      el.classList.remove('hidden');
    });
  }
  const securityTab = document.querySelector('.tabs button[data-tab="security"]');
  if (securityTab) securityTab.classList.remove('hidden');

  if ($('partner')) {
    $('partner').value = 'admin';
    $('partner').disabled = false;
  }
}

$('loginBtn').onclick = async () => {
  const username = $('username').value.trim().toLowerCase();
  const password = $('password').value;
  if (username !== 'admin' || !password) {
    msg('loginMsg', 'केवल Admin Username और Password से लॉगिन कर सकते हैं।');
    return;
  }
  try {
    await signInWithEmailAndPassword(auth, emailFor('admin'), password);
  } catch (e) {
    console.error(e);
    msg('loginMsg', 'Admin Login नहीं हुआ। Username और Password जाँचें।');
  }
};

$('logoutBtn').onclick = async () => {
  await signOut(auth);
};

document.querySelectorAll('.tabs button').forEach(button => {
  button.onclick = () => {
    document.querySelectorAll('.tabs button').forEach(item =>
      item.classList.toggle('active', item === button)
    );
    document.querySelectorAll('.tab').forEach(section =>
      section.classList.toggle('hidden', section.id !== button.dataset.tab)
    );
  };
});

onAuthStateChanged(auth, async user => {
  current = user;
  if (!user) {
    profile = null;
    setPublicReadOnly();
    try {
      await refresh();
    } catch (e) {
      console.error(e);
      msg('loginMsg', 'डेटा लोड नहीं हुआ। Firestore Rules जाँचें: ' + e.message);
    }
    return;
  }

  try {
    const username = usernameFromEmail(user.email);
    if (username !== 'admin') throw Error('इस ऐप में केवल Admin लॉगिन कर सकता है।');

    const snap = await getDoc(doc(db, 'users', user.uid));
    if (!snap.exists()) throw Error('Admin UID का users profile नहीं मिला।');

    profile = snap.data();
    if (profile.name !== users.admin ||
        profile.username !== 'admin' ||
        profile.role !== 'admin') {
      throw Error('Admin का Firestore Profile सही नहीं है।');
    }

    setAdminMode(profile);
    await refresh();
  } catch (e) {
    console.error(e);
    await signOut(auth);
    setPublicReadOnly();
    msg('loginMsg', e.message || 'Admin profile जाँच में समस्या आई।');
  }
});

async function addRecord(collectionName, data, messageId) {
  if (!current || !profile || profile.role !== 'admin') {
    msg(messageId, 'केवल Admin नई एंट्री कर सकता है।');
    return false;
  }
  try {
    await addDoc(collection(db, collectionName), {
      ...data,
      createdBy: current.uid,
      createdByName: profile.name,
      createdAt: serverTimestamp()
    });
    msg(messageId, 'रिकॉर्ड सुरक्षित हो गया।', true);
    await refresh();
    return true;
  } catch (e) {
    console.error(e);
    msg(messageId, 'Save नहीं हुआ: ' + e.message);
    return false;
  }
}

$('saveEntry').onclick = async () => {
  const amount = Number($('amount').value);
  if (!(amount > 0)) return msg('entryMsg', 'सही राशि डालें।');
  const ok = await addRecord('transactions', {
    type: $('type').value, amount, category: $('category').value,
    date: $('date').value, partner: $('partner').value,
    method: $('method').value, notes: $('notes').value
  }, 'entryMsg');
  if (ok) { $('amount').value = ''; $('notes').value = ''; }
};

$('saveSalary').onclick = async () => {
  const amount = Number($('salaryAmount').value);
  const name = $('staffName').value.trim();
  if (!name || !(amount > 0)) return msg('salaryMsg', 'Staff का नाम और सही Salary Amount भरें।');
  const ok = await addRecord('staffPayments', {
    staffName: name, amount, date: $('salaryDate').value,
    month: $('salaryMonth').value, status: $('salaryStatus').value,
    notes: $('salaryNote').value
  }, 'salaryMsg');
  if (ok) { $('salaryAmount').value = ''; $('salaryNote').value = ''; }
};

$('saveBird').onclick = async () => {
  const quantity = Number($('birdQty').value);
  if (!(quantity > 0)) return msg('birdMsg', 'Quantity डालें।');
  const ok = await addRecord('birdStock', {
    birdType: $('birdType').value, movement: $('birdMove').value,
    quantity, date: $('birdDate').value, notes: $('birdNote').value
  }, 'birdMsg');
  if (ok) { $('birdQty').value = ''; $('birdNote').value = ''; }
};

$('saveFeed').onclick = async () => {
  const quantity = Number($('feedQty').value);
  const type = $('feedType').value.trim();
  if (!type || !(quantity > 0)) return msg('feedMsg', 'Feed Type और सही Quantity भरें।');
  const ok = await addRecord('feedStock', {
    feedType: type, movement: $('feedMove').value, quantity,
    date: $('feedDate').value, notes: $('feedNote').value
  }, 'feedMsg');
  if (ok) { $('feedQty').value = ''; $('feedNote').value = ''; }
};

$('saveMort').onclick = async () => {
  const quantity = Number($('mortQty').value);
  if (!(quantity > 0)) return msg('mortMsg', 'Quantity डालें।');
  const ok = await addRecord('mortality', {
    birdType: $('mortType').value, quantity,
    date: $('mortDate').value, reason: $('mortReason').value
  }, 'mortMsg');
  if (ok) { $('mortQty').value = ''; $('mortReason').value = ''; }
};

$('changePass').onclick = async () => {
  if (!current || profile?.role !== 'admin') return;
  const oldPassword = $('oldPass').value;
  const newPassword = $('newPass').value;
  if (newPassword.length < 8) return msg('passMsg', 'नया Password कम से कम 8 अक्षर का रखें।');
  try {
    const credential = EmailAuthProvider.credential(current.email, oldPassword);
    await reauthenticateWithCredential(current, credential);
    await updatePassword(current, newPassword);
    $('oldPass').value = '';
    $('newPass').value = '';
    msg('passMsg', 'Password बदल गया।', true);
  } catch (e) {
    console.error(e);
    msg('passMsg', 'Password नहीं बदला। Current Password जाँचें।');
  }
};

async function readRows(collectionName) {
  const snapshot = await getDocs(
    query(collection(db, collectionName), orderBy('createdAt', 'desc'))
  );
  return snapshot.docs.map(item => ({ id: item.id, ...item.data() }));
}
function rowsHTML(rows, render, empty = 'अभी कोई रिकॉर्ड नहीं है।') {
  return rows.length ? rows.map(render).join('') : `<p class="muted">${empty}</p>`;
}

async function refresh() {
  const [transactionRows, birds, salaries, feeds, deaths] = await Promise.all([
    readRows('transactions'), readRows('birdStock'),
    readRows('staffPayments'), readRows('feedStock'), readRows('mortality')
  ]);
  transactions = transactionRows;
  birdRows = birds;

  let income = 0, expense = 0;
  transactions.forEach(row => {
    if (row.type === 'income' || row.type === 'investment') income += Number(row.amount || 0);
    if (row.type === 'expense') expense += Number(row.amount || 0);
  });
  $('incomeTotal').textContent = money(income);
  $('expenseTotal').textContent = money(expense);
  $('balanceTotal').textContent = money(income - expense);
  $('recordCount').textContent = transactions.length;

  $('recordList').innerHTML = rowsHTML(transactions, row => `
    <div class="row record">
      <div><b>${esc(row.category)}</b><div class="muted">${esc(row.date)} • ${esc(row.partner)}</div></div>
      <b>${row.type === 'expense' ? '−' : '+'}${money(row.amount)}</b>
    </div>`);
  $('recentTransactions').innerHTML = rowsHTML(transactions.slice(0, 5), row => `
    <div class="row"><span>${esc(row.category)}<small class="muted"> • ${esc(row.date)}</small></span><b>${money(row.amount)}</b></div>`);
  $('birdTotal').textContent = birds.reduce((sum, row) =>
    sum + (row.movement === 'in' ? 1 : -1) * Number(row.quantity || 0), 0);
  $('birdList').innerHTML = rowsHTML(birds, row => `
    <div class="row"><span>${esc(row.birdType)}<small class="muted"> • ${esc(row.date || '')}</small></span><b>${row.movement === 'in' ? '+' : '−'}${row.quantity}</b></div>`);
  $('salaryList').innerHTML = rowsHTML(salaries, row => `
    <div class="row"><span>${esc(row.staffName)}<small class="muted"> • ${esc(row.month || row.date)} • ${esc(row.status)}</small></span><b>${money(row.amount)}</b></div>`);
  $('feedList').innerHTML = rowsHTML(feeds, row => `
    <div class="row"><span>${esc(row.feedType)}<small class="muted"> • ${esc(row.date)}</small></span><b>${row.movement === 'in' ? '+' : '−'}${row.quantity} kg</b></div>`);
  $('mortList').innerHTML = rowsHTML(deaths, row => `
    <div class="row"><span>${esc(row.birdType)}<small class="muted"> • ${esc(row.date)} • ${esc(row.reason || '')}</small></span><b>${row.quantity}</b></div>`);

  const activities = [
    ...salaries.map(row => ({...row, kind:'Staff Salary'})),
    ...feeds.map(row => ({...row, kind:'Feed Stock'})),
    ...deaths.map(row => ({...row, kind:'Mortality'})),
    ...birds.map(row => ({...row, kind:'Bird Stock'}))
  ];
  $('recentActivities').innerHTML = rowsHTML(activities.slice(0, 8), row => `
    <div class="row"><span>${esc(row.kind)}<small class="muted"> • ${esc(row.date || '')}</small></span><b>${esc(row.staffName || row.feedType || row.birdType || 'Record')}</b></div>`);

  $('partnerList').innerHTML = Object.entries(users).map(([username, name]) => {
    const total = transactions.filter(row =>
      row.partner === username && row.type === 'investment'
    ).reduce((sum, row) => sum + Number(row.amount || 0), 0);
    return `<div class="row"><b>${esc(name)}</b><span>${money(total)}</span></div>`;
  }).join('');
}
