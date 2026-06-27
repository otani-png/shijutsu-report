/*
 * app.js … 施術報告書メーカー 本体
 * 役割：データの保存/読み込み（localStorage）、画面切替、各操作。
 * 文章の生成は templates.js の buildTexts() を呼ぶだけ。
 */

'use strict';

const STORAGE_KEY = 'shijutsu_report_data_v1';

// ===== データ層（localStorage のみ。外部には一切送らない） =====
let DB = { settings: {}, patients: [] };

function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) DB = JSON.parse(raw);
  } catch (e) {
    console.error('データ読み込みに失敗:', e);
  }
  if (!DB.settings) DB.settings = {};
  if (!Array.isArray(DB.patients)) DB.patients = [];
}

function saveDB() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DB));
  } catch (e) {
    alert('データの保存に失敗しました。ブラウザの空き容量をご確認ください。');
    console.error(e);
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function findPatient(id) {
  return DB.patients.find((p) => p.id === id) || null;
}

// ===== 画面の状態 =====
const UI = {
  view: 'home',
  patientId: null,
  draft: null,      // 作成中の報告書
  editingId: null,  // 既存報告を編集中ならそのid
};

// ===== 小さな道具 =====
const app = () => document.getElementById('app');

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 1800);
}

function go(view, opts = {}) {
  UI.view = view;
  if ('patientId' in opts) UI.patientId = opts.patientId;
  window.scrollTo(0, 0);
  render();
}

// 報告書ドラフトの初期値
function blankDraft() {
  return {
    id: uid(),
    date: formatToday(),
    frequency: '',
    sites: [], techniques: [], purposes: [],
    progressEval: '',
    progressBody: [], progressMind: [],
    notes: [], notesFree: '',
  };
}

// ===== 描画ふりわけ =====
function render() {
  switch (UI.view) {
    case 'home':        return renderHome();
    case 'patientForm': return renderPatientForm();
    case 'patient':     return renderPatient();
    case 'wizard':      return renderWizard();
    case 'preview':     return renderPreview();
    case 'settings':    return renderSettings();
    default:            return renderHome();
  }
}

// ========================================================
// 画面①：患者一覧（ホーム）
// ========================================================
function renderHome() {
  const patients = DB.patients.slice().sort((a, b) =>
    (lastReportDate(b) || '').localeCompare(lastReportDate(a) || ''));

  const list = patients.length
    ? patients.map((p) => `
        <div class="patient-item" data-open="${p.id}">
          <div>
            <div class="name">${esc(p.name)}</div>
            <div class="sub">${p.reports && p.reports.length
              ? '前回の報告：' + esc(lastReportDate(p) || '―')
              : 'まだ報告書はありません'}</div>
          </div>
          <div class="arrow">›</div>
        </div>`).join('')
    : `<div class="empty">まだ患者さんが登録されていません。<br>「＋ 新しい患者さんを登録」から始めましょう。</div>`;

  app().innerHTML = `
    <div class="view">
      ${settingsWarning()}
      <div class="panel">
        <button class="btn btn-primary btn-block" data-action="newPatient">＋ 新しい患者さんを登録</button>
      </div>
      <div class="panel">
        <h2 class="section-title">患者さん一覧</h2>
        ${list}
      </div>
    </div>`;

  app().querySelectorAll('[data-open]').forEach((eldom) =>
    eldom.addEventListener('click', () => go('patient', { patientId: eldom.dataset.open })));
  bindActions();
}

function lastReportDate(p) {
  if (!p.reports || !p.reports.length) return '';
  return p.reports[p.reports.length - 1].date || '';
}

// 施術所情報が未設定なら案内を出す
function settingsWarning() {
  const s = DB.settings || {};
  if (s.clinicName && s.practitionerName) return '';
  return `<div class="notice no-print">
    <strong>はじめに：</strong>「設定」で施術所名・施術者名などを登録すると、報告書に自動で入ります。
    <button class="btn" style="margin-top:8px" data-action="goSettings">設定をひらく</button>
  </div>`;
}

// ========================================================
// 画面②：患者の登録/編集フォーム
// ========================================================
function renderPatientForm() {
  const editing = UI.patientId ? findPatient(UI.patientId) : null;
  const p = editing || { name: '', birth: '', mainComplaint: '' };

  app().innerHTML = `
    <div class="view">
      <button class="back-link" data-action="back">‹ 戻る</button>
      <div class="panel">
        <h2 class="section-title">${editing ? '患者さんの情報を編集' : '新しい患者さんを登録'}</h2>
        <label class="field"><span>お名前 ※必須</span>
          <input type="text" id="f_name" value="${esc(p.name)}" placeholder="例）山田 太郎" />
        </label>
        <label class="field"><span>生年月日</span>
          <input type="text" id="f_birth" value="${esc(p.birth)}" placeholder="例）昭和20年5月3日" />
        </label>
        <label class="field"><span>主訴・対象部位など（メモ）</span>
          <textarea id="f_complaint" rows="3" placeholder="例）脳梗塞後遺症による左半身の麻痺。腰部・下肢の拘縮予防が目的。">${esc(p.mainComplaint)}</textarea>
        </label>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="savePatient">保存する</button>
          ${editing ? '<button class="btn btn-danger" data-action="deletePatient">この患者さんを削除</button>' : ''}
        </div>
      </div>
    </div>`;
  bindActions();
}

// ========================================================
// 画面③：患者詳細（情報＋報告書の履歴）
// ========================================================
function renderPatient() {
  const p = findPatient(UI.patientId);
  if (!p) return go('home');

  const reports = (p.reports || []).slice().reverse();
  const history = reports.length
    ? reports.map((r) => `
        <div class="report-item">
          <div class="date">${esc(r.date || '日付なし')}</div>
          <div class="muted">${esc(buildFrequencyText(r) || '')}</div>
          <div class="actions">
            <button class="btn" data-view-report="${r.id}">開く</button>
            <button class="btn btn-danger" data-del-report="${r.id}">削除</button>
          </div>
        </div>`).join('')
    : `<div class="empty">まだ報告書はありません。</div>`;

  app().innerHTML = `
    <div class="view">
      <button class="back-link" data-action="back">‹ 患者さん一覧へ</button>
      <div class="panel">
        <h2 class="section-title">${esc(p.name)} さん</h2>
        <div class="muted">生年月日：${esc(p.birth || '―')}</div>
        ${p.mainComplaint ? `<div style="margin-top:8px">${esc(p.mainComplaint).replace(/\n/g, '<br>')}</div>` : ''}
        <div class="btn-row" style="margin-top:12px">
          <button class="btn" data-action="editPatient">情報を編集</button>
        </div>
      </div>
      <div class="panel">
        <button class="btn btn-primary btn-block" data-action="newReport">＋ 新しい報告書を作る</button>
      </div>
      <div class="panel">
        <h2 class="section-title">これまでの報告書</h2>
        ${history}
      </div>
    </div>`;

  app().querySelectorAll('[data-view-report]').forEach((b) =>
    b.addEventListener('click', () => openExistingReport(b.dataset.viewReport)));
  app().querySelectorAll('[data-del-report]').forEach((b) =>
    b.addEventListener('click', () => deleteReport(b.dataset.delReport)));
  bindActions();
}

// ========================================================
// 画面④：報告書作成（選択フォーム）
// ========================================================
function chipGroupHTML(category, selectedIds, multi) {
  const sel = multi ? selectedIds : (selectedIds ? [selectedIds] : []);
  return `<div class="chip-group" data-chips="${category}" data-multi="${multi ? 1 : 0}">` +
    OPTIONS[category].map((o) => `
      <div class="chip ${sel.includes(o.id) ? 'selected' : ''}" data-id="${o.id}">
        ${esc(o.label)}${o.hint ? `<small>${esc(o.hint)}</small>` : ''}
      </div>`).join('') +
    `</div>`;
}

function renderWizard() {
  const p = findPatient(UI.patientId);
  if (!p) return go('home');
  const d = UI.draft;

  app().innerHTML = `
    <div class="view">
      <button class="back-link" data-action="back">‹ 戻る</button>
      <div class="panel">
        <h2 class="section-title">${esc(p.name)} さんの報告書を作る</h2>
        <p class="muted">あてはまる項目を選んでいくと、報告書の文章が自動でできます。</p>

        <div class="field-block">
          <span class="label">施術の頻度<span class="req">※1つ選択</span></span>
          ${chipGroupHTML('frequency', d.frequency, false)}
        </div>

        <div class="field-block">
          <span class="label">施術した部位<span class="req">※複数選べます</span></span>
          ${chipGroupHTML('sites', d.sites, true)}
        </div>

        <div class="field-block">
          <span class="label">使った手技<span class="req">※複数選べます</span></span>
          ${chipGroupHTML('techniques', d.techniques, true)}
        </div>

        <div class="field-block">
          <span class="label">施術の目的<span class="req">※複数選べます</span></span>
          ${chipGroupHTML('purposes', d.purposes, true)}
        </div>

        <div class="field-block">
          <span class="label">全体の評価<span class="req">※1つ選択</span></span>
          ${chipGroupHTML('progressEval', d.progressEval, false)}
        </div>

        <div class="field-block">
          <span class="label">身体面の変化</span>
          ${chipGroupHTML('progressBody', d.progressBody, true)}
        </div>

        <div class="field-block">
          <span class="label">精神面の変化</span>
          ${chipGroupHTML('progressMind', d.progressMind, true)}
        </div>

        <div class="field-block">
          <span class="label">特記すべき事項</span>
          ${chipGroupHTML('notes', d.notes, true)}
          <label class="field" style="margin-top:10px"><span>その他（自由に追記）</span>
            <textarea id="f_notesFree" rows="2" placeholder="例）ご家族より、夜間の入眠がスムーズになったとの報告あり。">${esc(d.notesFree)}</textarea>
          </label>
        </div>

        <button class="btn btn-primary btn-block" data-action="toPreview">文章を作成する →</button>
      </div>
    </div>`;

  // チップのクリック処理（再描画せずトグル）
  app().querySelectorAll('[data-chips]').forEach((group) => {
    const cat = group.dataset.chips;
    const multi = group.dataset.multi === '1';
    group.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => toggleChip(cat, chip.dataset.id, multi, group, chip));
    });
  });
  bindActions();
}

function toggleChip(category, id, multi, group, chip) {
  const d = UI.draft;
  if (multi) {
    const arr = d[category];
    const i = arr.indexOf(id);
    if (i >= 0) { arr.splice(i, 1); chip.classList.remove('selected'); }
    else { arr.push(id); chip.classList.add('selected'); }
  } else {
    // 単一選択：同じものをもう一度押したら解除
    const already = d[category] === id;
    group.querySelectorAll('.chip').forEach((c) => c.classList.remove('selected'));
    if (already) { d[category] = ''; }
    else { d[category] = id; chip.classList.add('selected'); }
  }
}

// ========================================================
// 画面⑤：プレビュー（編集可・コピー・印刷・保存）
// ========================================================
function renderPreview() {
  const p = findPatient(UI.patientId);
  if (!p) return go('home');
  const d = UI.draft;

  // 自由記述を取り込んでから生成
  const freeEl = document.getElementById('f_notesFree');
  if (freeEl) d.notesFree = freeEl.value;

  // 既存報告を編集中で、本文が手直し済みならそれを使う。なければ生成。
  const generated = buildTexts(p, d, DB.settings);
  const reportText = d.reportText != null ? d.reportText : generated.reportText;
  const coverText = d.coverText != null ? d.coverText : generated.coverText;

  app().innerHTML = `
    <div class="view">
      <button class="back-link no-print" data-action="backToWizard">‹ 選択しなおす</button>

      <div class="notice no-print">
        <strong>提出前に必ずご確認を：</strong>下の文章は選んだ内容から作った<strong>下書き</strong>です。
        言い回しや表現は、施術者ご本人が確認・修正してからお使いください。文章は直接編集できます。
      </div>

      <div class="panel">
        <div class="preview-block">
          <h3>① 施術報告書（医師への提出用）</h3>
          <textarea class="preview-text" id="t_report">${esc(reportText)}</textarea>
          <div class="btn-row no-print" style="margin-top:8px">
            <button class="btn" data-copy="t_report">本文をコピー</button>
            <button class="btn" data-action="regen">選択内容から作り直す</button>
          </div>
        </div>

        <div class="preview-block">
          <h3>② 添え状（やわらかい挨拶文）</h3>
          <textarea class="preview-text" id="t_cover" style="min-height:150px">${esc(coverText)}</textarea>
          <div class="btn-row no-print" style="margin-top:8px">
            <button class="btn" data-copy="t_cover">添え状をコピー</button>
          </div>
        </div>
      </div>

      <div class="panel no-print">
        <div class="btn-row">
          <button class="btn btn-primary" data-action="saveReport">この内容で保存する</button>
          <button class="btn" data-action="printReport">印刷する</button>
        </div>
        <p class="muted" style="margin-top:8px">※保存すると、この患者さんの履歴に残ります（端末内のみ）。</p>
      </div>
    </div>`;

  // コピー
  app().querySelectorAll('[data-copy]').forEach((b) =>
    b.addEventListener('click', () => copyFrom(b.dataset.copy)));
  bindActions();
}

function copyFrom(textareaId) {
  const ta = document.getElementById(textareaId);
  if (!ta) return;
  ta.select();
  navigator.clipboard
    ? navigator.clipboard.writeText(ta.value).then(() => toast('コピーしました')).catch(() => fallbackCopy(ta))
    : fallbackCopy(ta);
}
function fallbackCopy(ta) {
  try { document.execCommand('copy'); toast('コピーしました'); }
  catch (e) { toast('コピーできませんでした'); }
}

// ========================================================
// 画面⑥：設定（施術所情報 + バックアップ）
// ========================================================
function renderSettings() {
  const s = DB.settings || {};
  app().innerHTML = `
    <div class="view">
      <button class="back-link" data-action="back">‹ 戻る</button>
      <div class="panel">
        <h2 class="section-title">施術所の情報</h2>
        <p class="muted">ここで登録した内容が、報告書の署名欄に自動で入ります。</p>
        <label class="field"><span>施術所名</span><input type="text" id="s_clinic" value="${esc(s.clinicName)}" placeholder="例）○○マッサージ治療院" /></label>
        <label class="field"><span>住所</span><input type="text" id="s_address" value="${esc(s.address)}" /></label>
        <label class="field"><span>電話番号</span><input type="text" id="s_tel" value="${esc(s.tel)}" /></label>
        <label class="field"><span>FAX番号</span><input type="text" id="s_fax" value="${esc(s.fax)}" /></label>
        <label class="field"><span>メールアドレス</span><input type="text" id="s_email" value="${esc(s.email)}" /></label>
        <label class="field"><span>施術者氏名</span><input type="text" id="s_name" value="${esc(s.practitionerName)}" placeholder="例）大谷 ○○" /></label>
        <button class="btn btn-primary" data-action="saveSettings">保存する</button>
      </div>

      <div class="panel">
        <h2 class="section-title">データのバックアップ</h2>
        <p class="muted">データはこの端末のブラウザ内だけに保存されています。機種変更やブラウザのデータ消去に備えて、ときどき書き出しておくと安心です。</p>
        <div class="btn-row">
          <button class="btn" data-action="exportData">ファイルに書き出す</button>
          <button class="btn" data-action="importData">ファイルから読み込む</button>
        </div>
        <input type="file" id="importFile" accept="application/json" style="display:none" />
      </div>

      <div class="notice">
        <strong>ご注意：</strong>このアプリは医療・法務の助言を行うものではありません。
        作成される文章は下書きであり、提出前に施術者ご本人の確認が必要です。
      </div>
    </div>`;
  bindActions();
}

// ========================================================
// 操作（data-action）のまとめてバインド
// ========================================================
function bindActions() {
  app().querySelectorAll('[data-action]').forEach((b) => {
    b.addEventListener('click', () => handleAction(b.dataset.action));
  });
}

function handleAction(action) {
  switch (action) {
    case 'back': return historyBack();
    case 'goSettings':
    case 'openSettings': return go('settings');
    case 'newPatient': UI.patientId = null; return go('patientForm');
    case 'editPatient': return go('patientForm');
    case 'savePatient': return savePatient();
    case 'deletePatient': return deletePatient();
    case 'newReport': return startNewReport();
    case 'toPreview': return go('preview');
    case 'backToWizard': return go('wizard');
    case 'regen': UI.draft.reportText = null; UI.draft.coverText = null; return go('preview');
    case 'saveReport': return saveReport();
    case 'printReport': return window.print();
    case 'saveSettings': return saveSettings();
    case 'exportData': return exportData();
    case 'importData': return document.getElementById('importFile').click();
  }
}

// 「戻る」の行き先を文脈で決める
function historyBack() {
  if (UI.view === 'patientForm') return UI.patientId ? go('patient') : go('home');
  if (UI.view === 'patient') return go('home');
  if (UI.view === 'wizard') return go('patient');
  if (UI.view === 'settings') return go('home');
  return go('home');
}

// ===== 患者の保存/削除 =====
function savePatient() {
  const name = document.getElementById('f_name').value.trim();
  if (!name) { toast('お名前を入力してください'); return; }
  const data = {
    name,
    birth: document.getElementById('f_birth').value.trim(),
    mainComplaint: document.getElementById('f_complaint').value.trim(),
  };
  const editing = UI.patientId ? findPatient(UI.patientId) : null;
  if (editing) {
    Object.assign(editing, data);
  } else {
    const p = { id: uid(), ...data, reports: [] };
    DB.patients.push(p);
    UI.patientId = p.id;
  }
  saveDB();
  toast('保存しました');
  go('patient');
}

function deletePatient() {
  const p = findPatient(UI.patientId);
  if (!p) return;
  if (!confirm(`「${p.name}」さんと、その報告書をすべて削除します。よろしいですか？`)) return;
  DB.patients = DB.patients.filter((x) => x.id !== p.id);
  saveDB();
  toast('削除しました');
  go('home');
}

// ===== 報告書の作成/保存/閲覧/削除 =====
function startNewReport() {
  const p = findPatient(UI.patientId);
  UI.editingId = null;
  UI.draft = blankDraft();
  // 前回の報告があれば、選択内容を引き継ぐ（差分入力をラクに）
  if (p.reports && p.reports.length) {
    const prev = p.reports[p.reports.length - 1];
    ['frequency', 'sites', 'techniques', 'purposes', 'progressEval',
     'progressBody', 'progressMind', 'notes'].forEach((k) => {
      if (prev[k] != null) UI.draft[k] = Array.isArray(prev[k]) ? prev[k].slice() : prev[k];
    });
  }
  go('wizard');
}

function openExistingReport(reportId) {
  const p = findPatient(UI.patientId);
  const r = (p.reports || []).find((x) => x.id === reportId);
  if (!r) return;
  UI.editingId = reportId;
  UI.draft = JSON.parse(JSON.stringify(r)); // 保存済みの本文も含めて読み込む
  go('preview');
}

function saveReport() {
  const p = findPatient(UI.patientId);
  const d = UI.draft;
  // 編集された本文を取り込む
  const rep = document.getElementById('t_report');
  const cov = document.getElementById('t_cover');
  if (rep) d.reportText = rep.value;
  if (cov) d.coverText = cov.value;
  d.date = d.date || formatToday();

  if (!p.reports) p.reports = [];
  const idx = p.reports.findIndex((x) => x.id === d.id);
  if (idx >= 0) p.reports[idx] = d;       // 上書き
  else p.reports.push(d);                  // 新規追加

  saveDB();
  toast('保存しました');
  go('patient');
}

function deleteReport(reportId) {
  const p = findPatient(UI.patientId);
  const r = (p.reports || []).find((x) => x.id === reportId);
  if (!r) return;
  if (!confirm(`${r.date || 'この'} の報告書を削除します。よろしいですか？`)) return;
  p.reports = p.reports.filter((x) => x.id !== reportId);
  saveDB();
  toast('削除しました');
  render();
}

// ===== 設定の保存 =====
function saveSettings() {
  DB.settings = {
    clinicName: document.getElementById('s_clinic').value.trim(),
    address: document.getElementById('s_address').value.trim(),
    tel: document.getElementById('s_tel').value.trim(),
    fax: document.getElementById('s_fax').value.trim(),
    email: document.getElementById('s_email').value.trim(),
    practitionerName: document.getElementById('s_name').value.trim(),
  };
  saveDB();
  toast('設定を保存しました');
}

// ===== バックアップ（書き出し/読み込み） =====
function exportData() {
  const blob = new Blob([JSON.stringify(DB, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `施術報告書データ_${stamp}.backup.json`;
  a.click();
  URL.revokeObjectURL(url);
  toast('書き出しました');
}

function importDataFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || !Array.isArray(data.patients)) throw new Error('形式が不正です');
      if (!confirm('現在のデータを、読み込んだ内容で置きかえます。よろしいですか？')) return;
      DB = data;
      if (!DB.settings) DB.settings = {};
      saveDB();
      toast('読み込みました');
      go('home');
    } catch (e) {
      alert('読み込みに失敗しました。正しいバックアップファイルか確認してください。');
      console.error(e);
    }
  };
  reader.readAsText(file);
}

// ===== 起動 =====
function init() {
  loadDB();
  document.getElementById('navSettings').addEventListener('click', () => go('settings'));
  document.getElementById('appTitle').addEventListener('click', () => go('home'));
  document.getElementById('appTitle').style.cursor = 'pointer';

  // インポート用 file input は設定画面の描画後に存在するので、委譲で拾う
  document.addEventListener('change', (e) => {
    if (e.target && e.target.id === 'importFile' && e.target.files[0]) {
      importDataFile(e.target.files[0]);
      e.target.value = '';
    }
  });

  render();
}

document.addEventListener('DOMContentLoaded', init);
