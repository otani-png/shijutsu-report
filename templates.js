/*
 * templates.js
 * 選択肢の定義 + 文章パーツ + 文章生成ロジック。
 * 言い回しを変えたいときは、基本このファイルの中だけを直せばよい。
 *
 * 用語メモ：
 *  label … 報告書に出る正式な言葉（例「軽擦法」）
 *  hint  … 画面に小さく出す、やさしい補足（例「さする」）。なくてもよい。
 */

// ===== 選択肢の定義 =====
const OPTIONS = {
  // 施術の頻度（単一選択）
  frequency: [
    { id: 'w1', label: '週1回', n: 1 },
    { id: 'w2', label: '週2回', n: 2 },
    { id: 'w3', label: '週3回', n: 3 },
    { id: 'w4', label: '週4回', n: 4 },
    { id: 'w5', label: '週5回', n: 5 },
    { id: 'w6', label: '週6回', n: 6 },
  ],

  // 施術の部位（複数選択）
  sites: [
    { id: 'neck',       label: '頸部' },
    { id: 'shoulder',   label: '肩関節周囲' },
    { id: 'back',       label: '背部' },
    { id: 'lumbar',     label: '腰部' },
    { id: 'upper_limb', label: '上肢' },
    { id: 'hip',        label: '股関節周囲' },
    { id: 'knee',       label: '膝関節周囲' },
    { id: 'lower_limb', label: '下肢' },
    { id: 'whole',      label: '全身' },
  ],

  // 手技（複数選択）
  techniques: [
    { id: 'kousatsu', label: '軽擦法',        hint: 'さする' },
    { id: 'junetsu',  label: '揉捏法',        hint: 'もみほぐす' },
    { id: 'appaku',   label: '圧迫法',        hint: '押す' },
    { id: 'koda',     label: '叩打法',        hint: '軽く叩く' },
    { id: 'shindo',   label: '振戦法',        hint: '細かく揺らす' },
    { id: 'rom',      label: '関節可動域訓練', hint: '関節を動かす' },
    { id: 'stretch',  label: 'ストレッチ',     hint: '伸ばす' },
  ],

  // 施術の目的（複数選択）
  purposes: [
    { id: 'kinkincho', label: '筋緊張の緩和' },
    { id: 'ketsuryu',  label: '血行の改善' },
    { id: 'toutsu',    label: '疼痛の緩和' },
    { id: 'kousyuku',  label: '関節拘縮の予防' },
    { id: 'kadou',     label: '関節可動域の維持・改善' },
    { id: 'fushu',     label: '浮腫の軽減' },
    { id: 'kinryoku',  label: '筋力低下の予防' },
    { id: 'adl',       label: '日常生活動作（ADL）の維持' },
  ],

  // 全体評価（単一選択）
  progressEval: [
    { id: 'improved',          label: '改善している',     phrase: '改善傾向にある' },
    { id: 'slightly_improved', label: 'やや改善している',  phrase: 'やや改善がみられる' },
    { id: 'maintained',        label: '維持できている',    phrase: '概ね維持できている' },
    { id: 'slightly_declined', label: 'やや低下している',  phrase: 'やや低下がみられる' },
  ],

  // 身体面の変化（複数選択）
  progressBody: [
    { id: 'pain_down',     label: '痛みが軽減した',            phrase: '痛みの軽減' },
    { id: 'rom_up',        label: '関節の動く範囲が広がった',   phrase: '関節可動域の拡大' },
    { id: 'edema_down',    label: 'むくみが軽減した',          phrase: '浮腫の軽減' },
    { id: 'gait_stable',   label: '歩行が安定してきた',        phrase: '歩行の安定' },
    { id: 'transfer_easy', label: '移乗（乗り移り）が楽になった', phrase: '移乗動作の改善' },
    { id: 'stiffness_down',label: '筋肉のこわばりが和らいだ',   phrase: '筋緊張の緩和' },
    { id: 'no_contracture',label: '拘縮の進行がみられない',    phrase: '関節拘縮の進行抑制' },
  ],

  // 精神面の変化（複数選択）
  progressMind: [
    { id: 'calm',       label: '精神的に落ち着いている', phrase: '精神的な安定' },
    { id: 'sleep',      label: '睡眠の状態が良くなった', phrase: '睡眠状態の改善' },
    { id: 'motivation', label: '生活への意欲が出てきた', phrase: '生活意欲の向上' },
    { id: 'expression', label: '表情が明るくなった',     phrase: '表情の明るさ' },
  ],

  // 特記すべき事項（複数選択）
  notes: [
    { id: 'continue',   label: '症状の維持・改善のため施術の継続が必要と考えられる' },
    { id: 'bp_caution', label: '血圧の変動に留意して施術している' },
    { id: 'family',     label: 'ご家族の協力が得られている' },
    { id: 'season',     label: '季節の変わり目のため体調変化に留意している' },
    { id: 'no_event',   label: '施術に伴う特段の問題は生じていない' },
  ],
};

// ===== 補助関数 =====

// id配列を、定義から label（または好きなキー）に変換して並べる
function labelsOf(category, ids, key = 'label') {
  if (!ids || !ids.length) return [];
  const list = OPTIONS[category] || [];
  return ids
    .map((id) => list.find((o) => o.id === id))
    .filter(Boolean)
    .map((o) => o[key]);
}

// 「A、B、C」の形でつなぐ
function joinJa(arr) {
  return arr.join('、');
}

// 単一選択の定義を1件取り出す
function findOne(category, id) {
  return (OPTIONS[category] || []).find((o) => o.id === id) || null;
}

// ===== 文章生成 本体 =====
//
// report オブジェクトの想定キー：
//   frequency(文字列id), sites[], techniques[], purposes[],
//   progressEval(id), progressBody[], progressMind[], notes[], notesFree(自由記述)
//
// patient … { name, birth, mainComplaint }
// settings … { clinicName, address, tel, fax, email, practitionerName }

// 「施術の内容」欄の文章
function buildContentText(report) {
  const sites = labelsOf('sites', report.sites);
  const techs = labelsOf('techniques', report.techniques);
  const purposes = labelsOf('purposes', report.purposes);

  const parts = [];
  if (sites.length && techs.length) {
    parts.push(`${joinJa(sites)}を中心に、${joinJa(techs)}を用いた施術を行っております。`);
  } else if (sites.length) {
    parts.push(`${joinJa(sites)}を中心に施術を行っております。`);
  } else if (techs.length) {
    parts.push(`${joinJa(techs)}を用いた施術を行っております。`);
  }
  if (purposes.length) {
    parts.push(`主に${joinJa(purposes)}を目的としております。`);
  }
  return parts.join('');
}

// 「施術の頻度」欄の文章
function buildFrequencyText(report) {
  const f = findOne('frequency', report.frequency);
  return f ? f.label : '';
}

// 「患者の状態・経過」欄の文章
function buildProgressText(report) {
  const body = labelsOf('progressBody', report.progressBody, 'phrase');
  const mind = labelsOf('progressMind', report.progressMind, 'phrase');
  const evalDef = findOne('progressEval', report.progressEval);

  const parts = [];
  parts.push('前回の御報告以降、');
  if (body.length) {
    parts.push(`身体面におきましては、${joinJa(body)}がみられます。`);
  }
  if (mind.length) {
    parts.push(`精神面におきましては、${joinJa(mind)}がみられます。`);
  }
  if (!body.length && !mind.length) {
    parts.push('大きな状態の変化はみられず、');
  }
  if (evalDef) {
    parts.push(`現在の症状は全体として${evalDef.phrase}状態と考えております。`);
  }
  return parts.join('');
}

// 「特記すべき事項」欄の文章
function buildNotesText(report) {
  const items = labelsOf('notes', report.notes);
  const lines = items.slice();
  if (report.notesFree && report.notesFree.trim()) {
    lines.push(report.notesFree.trim());
  }
  if (!lines.length) return '';
  // 箇条書きではなく、自然な文として「・」で区切る
  return lines.map((t) => `・${t}`).join('\n');
}

// 施術報告書 本文（医師宛・厚労省様式の流れに沿った全文）
function buildReportText(patient, report, settings) {
  const today = report.date || formatToday();
  const s = settings || {};
  const content = buildContentText(report) || '（施術の内容を選択してください）';
  const freq = buildFrequencyText(report) || '（頻度を選択してください）';
  const progress = buildProgressText(report) || '（状態・経過を選択してください）';
  const notes = buildNotesText(report) || '特になし';

  return (
`施術報告書

　　　　　　　　　　　　　　医師　　　　　様

　以下のとおり、施術の状況を御報告いたします。
　本報告を御覧いただくとともに、直近の診察に基づいて、施術継続の再同意の可否について御判断いただきますようお願いいたします。
　御不明な点等がございましたら、下記まで御連絡いただきますようお願いいたします。

患者氏名　：${patient.name || ''}
生年月日　：${patient.birth || ''}

【施術の内容】
${content}

【施術の頻度】
${freq}

【患者の状態・経過】
${progress}

【特記すべき事項】
${notes}

　　　　　　　　　　　　　　　　　　　　${today}
　施術所名　：${s.clinicName || ''}
　住　　所　：${s.address || ''}
　電話・FAX：${s.tel || ''}　/　${s.fax || ''}
　メール　　：${s.email || ''}
　施術者氏名：${s.practitionerName || ''}`
  );
}

// 添え状（やわらかい挨拶文）
function buildCoverText(patient, report, settings) {
  const s = settings || {};
  const name = patient.name || '患者';
  const sender = [s.clinicName, s.practitionerName].filter(Boolean).join('　') || '';

  // 要約の一文（状態・経過から短く）
  const evalDef = findOne('progressEval', report.progressEval);
  let summary = '';
  if (evalDef) {
    summary = `${name}様の現在の状態は、全体として${evalDef.phrase}と感じております。`;
  }

  const lines = [
    `${name}様の主治医の先生`,
    '',
    'いつも大変お世話になっております。',
    sender ? `${sender}でございます。` : '',
    '',
    `日頃より${name}様の療養にあたり、温かい御高診を賜り誠にありがとうございます。`,
    `このたび、${name}様の施術の状況につきまして施術報告書を作成いたしましたので、御高覧いただけますと幸いです。`,
    summary,
    '',
    'ご多忙のところ恐れ入りますが、直近の診察に基づき、施術継続の再同意の可否につきまして御判断いただけますようお願い申し上げます。',
    '今後とも何卒よろしくお願い申し上げます。',
  ];
  return lines.filter((l) => l !== undefined).join('\n').replace(/\n{3,}/g, '\n\n');
}

// 今日の日付（令和表記 + 西暦の併記はせず、見やすい和暦風）
function formatToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  return `${y}年${m}月${day}日`;
}

// まとめて生成
function buildTexts(patient, report, settings) {
  return {
    reportText: buildReportText(patient, report, settings),
    coverText: buildCoverText(patient, report, settings),
  };
}
