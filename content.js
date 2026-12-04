(function() {
  if (window.__mikaExtActive) return;
  window.__mikaExtActive = true;

  const STORAGE_KEY = 'mika_miss_history_v1';
  let recordData = [];
  let lastRecorded = null;

  const savedRaw = localStorage.getItem(STORAGE_KEY);
  let currentMisses = [];
  let totalMisses = (!savedRaw || isNotJson(savedRaw)) ? [] : JSON.parse(savedRaw);
  let prevErrCount = 0;
  let activeTab = 'current'; // 'current' or 'total'

  // 共通スタイル定義
  const BTN_BASE_STYLE = {
    padding: '6px 10px', cursor: 'pointer', border: 'none',
    borderRadius: '4px', color: 'white', fontWeight: 'bold', fontSize: '12px'
  };
  const SECTION_TITLE_STYLE = { fontSize: '12px', color: '#888', marginBottom: '5px' };

  // ==========================================
  // 1. キー入力を監視してミスタイプ詳細を記録
  // ==========================================
  window.addEventListener('keydown', (e) => {
    if (window.MIKA_practice_end_flag || window.MIKA_type_end_flag) return;
    if (e.key.length !== 1) return;

    const beforeErr = window.MIKA_type_err_count || 0;
    const expectedChar = window.MIKA_key_char || window.MIKA_guide_char || '?';
    const currentWord = window.MIKA_kana || window.MIKA_romaji || '';

    setTimeout(() => recordMissIfOccurred(beforeErr, expectedChar, currentWord, e.key), 0);
  }, true);

  function recordMissIfOccurred(beforeErr, expectedChar, currentWord, typedKey) {
    const afterErr = window.MIKA_type_err_count || 0;

    if (afterErr < prevErrCount) {
      currentMisses = [];
    }

    if (afterErr > beforeErr) {
      const missInfo = {
        expected: String(expectedChar).toLowerCase(),
        typed: typedKey.toLowerCase(),
        word: String(currentWord).trim(),
        time: new Date().toLocaleTimeString()
      };
      currentMisses.push(missInfo);
      totalMisses.push(missInfo);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(totalMisses));
    }
    prevErrCount = afterErr;
  }

  // ==========================================
  // 2. 右下の操作パネル作成
  // ==========================================
  const statusText = create('div', '✅ 自動記録：待機中...', {
    style: { marginBottom: '10px', fontWeight: 'bold', fontSize: '13px' }
  });

  const resetBtn = create('button', '🔄 リセット', {
    style: { ...BTN_BASE_STYLE, backgroundColor: '#e74c3c' },
    events: {
      click: () => {
        recordData = [];
        statusText.innerText = '🔄 リセット済（次が第1回）';
        statusText.style.color = '#f1c40f';
      }
    }
  });

  const statsBtn = create('button', '📊 ミス分析', {
    style: { ...BTN_BASE_STYLE, backgroundColor: '#3498db' },
    events: {
      click: () => {
        const isHidden = modal.style.display === 'none';
        modal.style.display = isHidden ? 'block' : 'none';
        if (isHidden) renderModal();
      }
    }
  });

  const btnContainer = create('div', [resetBtn, statsBtn], {
    style: { display: 'flex', gap: '8px', justifyContent: 'center' }
  });

  const panel = create('div', [statusText, btnContainer], {
    style: {
      position: 'fixed', bottom: '20px', right: '20px', padding: '14px',
      backgroundColor: 'rgba(0, 0, 0, 0.85)', color: '#fff', borderRadius: '8px',
      zIndex: '9999', fontFamily: 'sans-serif', boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
      textAlign: 'center', minWidth: '200px'
    }
  });

  // ==========================================
  // 3. ミス分析モーダル（パーツ生成関数）
  // ==========================================
  const modal = create('div', [], {
    style: {
      display: 'none', position: 'fixed', top: '50%', left: '50%',
      transform: 'translate(-50%, -50%)', width: '420px', maxHeight: '80vh',
      backgroundColor: '#1e1e1e', color: '#f0f0f0', borderRadius: '10px',
      padding: '20px', zIndex: '10000', boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
      fontFamily: 'sans-serif', overflowY: 'auto', border: '1px solid #444'
    }
  });

  append(document.body, [panel, modal]);

  function createModalHeader() {
    const title = create('h3', '📊 ミスタイプ分析', { style: { margin: '0', fontSize: '16px' } });
    const closeBtn = create('button', '✕', {
      style: { background: 'none', border: 'none', color: '#aaa', fontSize: '18px', cursor: 'pointer' },
      events: { click: () => { modal.style.display = 'none'; } }
    });
    return create('div', [title, closeBtn], {
      style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }
    });
  }

  function createTabBtn(tabKey, label) {
    return create('button', label, {
      style: {
        ...BTN_BASE_STYLE,
        flex: '1',
        backgroundColor: activeTab === tabKey ? '#3498db' : '#333'
      },
      events: {
        click: () => {
          activeTab = tabKey;
          renderModal();
        }
      }
    });
  }

  function createTabBar() {
    const currentTab = createTabBtn('current', `今回 (${currentMisses.length}回)`);
    const totalTab = createTabBtn('total', `累計 (${totalMisses.length}回)`);
    return create('div', [currentTab, totalTab], {
      style: { display: 'flex', gap: '8px', marginBottom: '15px' }
    });
  }

  function createRankingRow([char, info]) {
    const detailNodes = Object.entries(info.mistyped)
      .sort((a, b) => b[1] - a[1])
      .flatMap(([t, c], i) => [
        i > 0 ? ', ' : null,
        create('span', t, { color: '#ff7675' }),
        `×${c}`
      ]);

    const leftSpan = create('span', [create('strong', char), `：${info.count}回`]);
    const rightSpan = create('span', ['誤爆: ', ...detailNodes], { style: { fontSize: '12px', color: '#ccc' } });

    return create('div', [leftSpan, rightSpan], {
      style: {
        padding: '6px 0', borderBottom: '1px solid #333',
        display: 'flex', justifyContent: 'space-between', fontSize: '14px'
      }
    });
  }

  function createRankingSection(data) {
    const summary = {};
    data.forEach(({ expected, typed }) => {
      if (!summary[expected]) summary[expected] = { count: 0, mistyped: {} };
      summary[expected].count++;
      summary[expected].mistyped[typed] = (summary[expected].mistyped[typed] || 0) + 1;
    });

    const sorted = Object.entries(summary).sort((a, b) => b[1].count - a[1].count);
    const items = sorted.length === 0
      ? [create('p', 'ミスタイプはまだありません。', { style: { color: '#aaa', fontSize: '13px' } })]
      : sorted.map(createRankingRow);

    const heading = create('div', '▼ 文字別ミスランキング', { style: SECTION_TITLE_STYLE });
    return create('div', [heading, ...items], { style: { marginBottom: '15px' } });
  }

  function createRecentRow(m) {
    const wordLabel = m.word ? `[${m.word}] ` : '';
    const expectedNode = create('b', m.expected, { color: '#55efc4' });
    const typedNode = create('b', m.typed, { color: '#ff7675' });

    return create('div', [wordLabel, '正解 ', expectedNode, ' → 誤入力 ', typedNode], {
      style: { fontSize: '12px', color: '#bbb', padding: '3px 0' }
    });
  }

  function createRecentSection(data) {
    if (data.length === 0) return null;

    const heading = create('div', '▼ 直近のミス履歴（最大20件）', { style: SECTION_TITLE_STYLE });
    const rows = data.slice(-20).reverse().map(createRecentRow);
    const listBox = create('div', rows, {
      style: { maxHeight: '140px', overflowY: 'auto', backgroundColor: '#111', padding: '8px', borderRadius: '4px' }
    });

    return create('div', [heading, listBox], { style: { marginBottom: '15px' } });
  }

  function createClearButton() {
    if (activeTab !== 'total' || totalMisses.length === 0) return null;

    return create('button', '累計ミスデータを全消去', {
      style: { ...BTN_BASE_STYLE, width: '100%', backgroundColor: '#c0392b', fontWeight: 'normal' },
      events: {
        click: () => {
          if (!confirm('累計のミスタイプデータをすべて消去しますか？')) return;
          totalMisses = [];
          localStorage.removeItem(STORAGE_KEY);
          renderModal();
        }
      }
    });
  }

  function renderModal() {
    const data = activeTab === 'current' ? currentMisses : totalMisses;
    const sections = [
      createModalHeader(),
      createTabBar(),
      createRankingSection(data),
      createRecentSection(data),
      createClearButton()
    ].filter(Boolean);

    modal.textContent = '';
    append(modal, sections);
  }

  // ==========================================
  // 4. 記録の自動取得処理（既存機能）
  // ==========================================
  function checkResult() {
    if (!window.MIKA_practice_end_flag && !window.MIKA_type_end_flag) return;

    const daken = window.MIKA_type_count;
    const sokudo = window.MIKA_type_speed || window.MIKA_type_speed2;
    const miss = window.MIKA_type_err_count;
    if (daken === undefined || sokudo === undefined || miss === undefined) return;

    const d = String(daken);
    const s = typeof sokudo === 'number' ? sokudo.toFixed(1) : String(sokudo);
    const m = String(miss);

    if (lastRecorded && lastRecorded.d === d && lastRecorded.s === s && lastRecorded.m === m) return;

    recordData.push({ d, s, m });
    lastRecorded = { d, s, m };

    const tsv = recordData.map(x => `${x.d}\t${x.s}\t${x.m}`).join('\n');
    navigator.clipboard.writeText(tsv).then(() => {
      statusText.innerText = `📋 第${recordData.length}回 記録完了！（コピー済）`;
      statusText.style.color = '#2ecc71';
    });
  }

  setInterval(checkResult, 500);
})();