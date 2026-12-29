const $ = id => document.getElementById(id);

// ---------- Password checker (runs only in the browser) ----------
const common = ['password', '123456', '12345678', 'qwerty', 'admin', 'iloveyou', 'password123', 'password@123'];

function checkPassword() {
  const pw = $('pw').value;
  const rules = [
    [pw.length >= 12, 'Use at least 12 characters'],
    [/[a-z]/.test(pw) && /[A-Z]/.test(pw), 'Mix capital and small letters'],
    [/\d/.test(pw), 'Add a number'],
    [/[^A-Za-z0-9]/.test(pw), 'Add a symbol'],
    [pw.length > 0 && !common.includes(pw.toLowerCase()), 'Avoid common passwords'],
  ];
  let score = rules.filter(r => r[0]).length;
  if (common.includes(pw.toLowerCase())) score = 1;
  else if (pw.length < 8) score = Math.min(score, 2);
  $('meter').value = pw ? score : 0;
  $('strength').textContent = !pw ? '' : score <= 2 ? 'Weak' : score <= 4 ? 'Medium' : 'Strong';
  $('advice').replaceChildren(...(pw ? rules.filter(r => !r[0]).map(r => item(r[1])) : []));
}
function item(text) {
  const li = document.createElement('li');
  li.textContent = text; // textContent stops injected HTML (XSS)
  return li;
}
$('pw').oninput = checkPassword;
$('show').onchange = e => $('pw').type = e.target.checked ? 'text' : 'password';

// ---------- Quiz ----------
// q = question, o = options, a = position of the right answer (starts at 0)
const quiz = [
  { q: 'Someone asks for your OTP to "verify your account". What do you do?', o: ['Share it', 'Refuse', 'Share half of it'], a: 1 },
  { q: 'Which password is strongest?', o: ['rahul2005', 'P@ssw0rd', 'mango-Train7-river-cloud'], a: 2 },
  { q: 'Do you need your UPI PIN to receive money?', o: ['No', 'Yes', 'Only for large amounts'], a: 0 },
  { q: 'Which link is most suspicious for a bank called MyBank?', o: ['mybank.com', 'mybank.com.verify-login.xyz', 'mybank.com/help'], a: 1 },
  { q: 'What does two-factor authentication add?', o: ['A faster login', 'A second proof that it is you', 'A longer username'], a: 1 },
];
quiz.forEach((item, i) => {
  const box = document.createElement('fieldset');
  box.innerHTML = `<legend>${item.q}</legend>` +
    item.o.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}"> ${o}</label>`).join('');
  $('questions').append(box);
});

async function api(url, data) {
  const res = await fetch(url, data && { method: 'POST', body: JSON.stringify(data) });
  if (!res.ok) throw new Error('Request failed');
  return res.json();
}

$('submitQuiz').onclick = async () => {
  const answers = quiz.map((_, i) => document.querySelector(`input[name=q${i}]:checked`));
  if (answers.includes(null)) return $('result').textContent = 'Answer every question first.';
  const score = answers.filter((el, i) => Number(el.value) === quiz[i].a).length;
  const wrong = answers.map((el, i) => Number(el.value) === quiz[i].a ? null : i + 1).filter(Boolean);
  $('result').textContent = `You scored ${score}/${quiz.length}.` + (wrong.length ? ` Review question ${wrong.join(', ')}.` : '');
  try {
    await api('/api/scores', { score, total: quiz.length });
    loadDashboard();
  } catch { $('result').textContent += ' The score could not be saved.'; }
};

// ---------- Scam log ----------
async function loadScams() {
  const scams = await api('/api/scams');
  $('scamList').replaceChildren(...scams.map(s => item(`${s.type}: ${s.details} (${s.date.slice(0, 10)})`)));
}
$('saveScam').onclick = async () => {
  try {
    await api('/api/scams', { type: $('type').value, details: $('details').value });
    $('details').value = '';
    $('logMsg').textContent = 'Scam saved.';
    loadScams();
  } catch { $('logMsg').textContent = 'Not saved. Write what happened and try again.'; }
};

// ---------- Dashboard ----------
async function loadDashboard() {
  const scores = await api('/api/scores');
  if (!scores.length) return $('summary').textContent = 'No scores yet. Take the quiz to see your progress.';
  const percent = s => Math.round(s.score / s.total * 100);
  $('summary').textContent = `Attempts: ${scores.length}. Best score: ${Math.max(...scores.map(percent))}%.`;
  $('chart').replaceChildren(...scores.slice(-10).map(s => {
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.width = percent(s) + '%';
    bar.textContent = percent(s) + '%';
    return bar;
  }));
}
loadScams();
loadDashboard();
