(function() {
  if (window.__mikaExtActive) return;
  window.__mikaExtActive = true;

  const STORAGE_KEY = 'mika_miss_history_v1';
  let recordData = [];
  let lastRecorded = null;

  // 今回のミス・累計のミスを保持
  let currentMisses = [];
  let totalMisses = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  let prevErrCount = 0;

  // ==========================================
  // 1. キー入力を監視してミスタイプ詳細を記録
  // ==========================================
  window.addEventListener('keydown', (e) => {
    // 練習中かつ文字キーが押された時のみ判定
    if (window.MIKA_practice_end_flag || window.MIKA_type_end_flag) return;
    if (e.key.length !== 1) return;

    // 処理前の状態（本来打つべき文字・お題・エラー数）をスナップショット
    const beforeErr = window.MIKA_type_err_count || 0;
    const expectedChar = window.MIKA_key_char || window.MIKA_guide_char || '?';
    const currentWord = window.MIKA_kana || window.MIKA_romaji || '';

    // 美佳タイプ側の判定処理が終わった直後にエラー数が増えたかチェック
    setTimeout(() => {
      const afterErr = window.MIKA_type_err_count || 0;

      // 新しい練習が始まってエラー数がリセットされた場合
      if (afterErr < prevErrCount) {
        currentMisses = [];
      }

      if (afterErr > beforeErr) {
        const missInfo = {
          expected: String(expectedChar).toLowerCase(),
          typed: e.key.toLowerCase(),
          word: String(currentWord).trim(),
          time: new Date().toLocaleTimeString()
        };
        currentMisses.push(missInfo);
        totalMisses.push(missInfo);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(totalMisses));
      }
      prevErrCount = afterErr;
    }, 0);
  }, true); // キャプチャフェーズで美佳タイプ本体より先に実行

  // ==========================================
  // 2. 右下の操作パネル作成
  // ==========================================
  const panel = document.createElement('div');
  Object.assign(panel.style, {
    position: 'fixed', bottom: '20px', right: '20px', padding: '14px',
    backgroundColor: 'rgba(0, 0, 0, 0.85)', color: '#fff', borderRadius: '8px',
    zIndex: '9999', fontFamily: 'sans-serif', boxShadow: '0 4px 10px rgba(0,0,0,0.4)',
    textAlign: 'center', minWidth: '200px'
  });

  const statusText = document.createElement('div');
  statusText.innerText = '✅ 自動記録：待機中...';
  Object.assign(statusText.style, { marginBottom: '10px', fontWeight: 'bold', fontSize: '13px' });

  const btnContainer = document.createElement('div');
  Object.assign(btnContainer.style, { display: 'flex', gap: '8px', justifyContent: 'center' });

  const resetBtn = document.createElement('button');
  resetBtn.innerText = '🔄 リセット';
  Object.assign(resetBtn.style, {
    padding: '6px 10px', cursor: 'pointer', border: 'none', borderRadius: '4px',
    backgroundColor: '#e74c3c', color: 'white', fontWeight: 'bold', fontSize: '12px'
  });
  resetBtn.onclick = () => {
    recordData = [];
    statusText.innerText = '🔄 リセット済（次が第1回）';
    statusText.style.color = '#f1c40f';
  };

  const statsBtn = document.createElement('button');
  statsBtn.innerText = '📊 ミス分析';
  Object.assign(statsBtn.style, {
    padding: '6px 10px', cursor: 'pointer', border: 'none', borderRadius: '4px',
    backgroundColor: '#3498db', color: 'white', fontWeight: 'bold', fontSize: '12px'
  });

  btnContainer.appendChild(resetBtn);
  btnContainer.appendChild(statsBtn);
  panel.appendChild(statusText);
  panel.appendChild(btnContainer);
  document.body.appendChild(panel);

  // ==========================================
  // 3. ミス分析モーダル（ポップアップ画面）
  // ==========================================
  const modal = document.createElement('div');
  Object.assign(modal.style, {
    display: 'none', position: 'fixed', top: '50%', left: '50%',
    transform: 'translate(-50%, -50%)', width: '420px', maxHeight: '80vh',
    backgroundColor: '#1e1e1e', color: '#f0f0f0', borderRadius: '10px',
    padding: '20px', zIndex: '10000', boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
    fontFamily: 'sans-serif', overflowY: 'auto', border: '1px solid #444'
  });

  let activeTab = 'current'; // 'current' or 'total'

  function renderModal() {
    const data = activeTab === 'current' ? currentMisses : totalMisses;

    // 文字ごとの集計と誤爆の内訳を作成
    const summary = {};
    data.forEach(m => {
      if (!summary[m.expected]) summary[m.expected] = { count: 0, mistyped: {} };
      summary[m.expected].count++;
      summary[m.expected].mistyped[m.typed] = (summary[m.expected].mistyped[m.typed] || 0) + 1;
    });

    // 回数が多い順にソート
    const sorted = Object.entries(summary).sort((a, b) => b[1].count - a[1].count);

    const rankingHtml = sorted.length === 0
      ? '<p style="color:#aaa; font-size:13px;">ミスタイプはまだありません。</p>'
      : sorted.map(([char, info]) => {
          const details = Object.entries(info.mistyped)
            .sort((a, b) => b[1] - a[1])
            .map(([t, c]) => `<span style="color:#ff7675;">${t}</span>×${c}`)
            .join(', ');
          return `<div style="padding:6px 0; border-bottom:1px solid #333; display:flex; justify-content:space-between; font-size:14px;">
            <span><strong>${char}</strong>：${info.count}回</span>
            <span style="font-size:12px; color:#ccc;">誤爆: ${details}</span>
          </div>`;
        }).join('');

    // 直近20件の履歴
    const recentHtml = data.slice(-20).reverse().map(m => {
      const wordLabel = m.word ? `[${m.word}] ` : '';
      return `<div style="font-size:12px; color:#bbb; padding:3px 0;">
        ${wordLabel}正解 <b style="color:#55efc4;">${m.expected}</b> → 誤入力 <b style="color:#ff7675;">${m.typed}</b>
      </div>`;
    }).join('');

    modal.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
        <h3 style="margin:0; font-size:16px;">📊 ミスタイプ分析</h3>
        <button id="mikaCloseModal" style="background:none; border:none; color:#aaa; font-size:18px; cursor:pointer;">✕</button>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:15px;">
        <button id="tabCurrent" style="flex:1; padding:6px; border:none; border-radius:4px; cursor:pointer; font-weight:bold; background:${activeTab==='current'?'#3498db':'#333'}; color:#fff;">今回 (${currentMisses.length}回)</button>
        <button id="tabTotal" style="flex:1; padding:6px; border:none; border-radius:4px; cursor:pointer; font-weight:bold; background:${activeTab==='total'?'#3498db':'#333'}; color:#fff;">累計 (${totalMisses.length}回)</button>
      </div>
      <div style="margin-bottom:15px;">
        <div style="font-size:12px; color:#888; margin-bottom:5px;">▼ 文字別ミスランキング</div>
        ${rankingHtml}
      </div>
      ${data.length > 0 ? `
        <div style="margin-bottom:15px;">
          <div style="font-size:12px; color:#888; margin-bottom:5px;">▼ 直近のミス履歴（最大20件）</div>
          <div style="max-height:140px; overflow-y:auto; background:#111; padding:8px; border-radius:4px;">${recentHtml}</div>
        </div>
      ` : ''}
      ${activeTab === 'total' && totalMisses.length > 0 ? `
        <button id="clearTotalMisses" style="width:100%; padding:6px; background:#c0392b; color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:12px;">累計ミスデータを全消去</button>
      ` : ''}
    `;

    modal.querySelector('#mikaCloseModal').onclick = () => { modal.style.display = 'none'; };
    modal.querySelector('#tabCurrent').onclick = () => { activeTab = 'current'; renderModal(); };
    modal.querySelector('#tabTotal').onclick = () => { activeTab = 'total'; renderModal(); };
    const clearBtn = modal.querySelector('#clearTotalMisses');
    if (clearBtn) {
      clearBtn.onclick = () => {
        if (confirm('累計のミスタイプデータをすべて消去しますか？')) {
          totalMisses = [];
          localStorage.removeItem(STORAGE_KEY);
          renderModal();
        }
      };
    }
  }

  statsBtn.onclick = () => {
    modal.style.display = modal.style.display === 'none' ? 'block' : 'none';
    if (modal.style.display === 'block') renderModal();
  };
  document.body.appendChild(modal);

  // ==========================================
  // 4. 記録の自動取得処理（既存機能）
  // ==========================================
  function checkResult() {
    if (window.MIKA_practice_end_flag || window.MIKA_type_end_flag) {
      const daken = window.MIKA_type_count;
      const sokudo = window.MIKA_type_speed || window.MIKA_type_speed2;
      const miss = window.MIKA_type_err_count;

      if (daken !== undefined && sokudo !== undefined && miss !== undefined) {
        const d = String(daken);
        const s = typeof sokudo === 'number' ? sokudo.toFixed(1) : String(sokudo);
        const m = String(miss);

        if (!lastRecorded || lastRecorded.d !== d || lastRecorded.s !== s || lastRecorded.m !== m) {
          recordData.push({ d, s, m });
          lastRecorded = { d, s, m };

          const tsv = recordData.map(x => `${x.d}\t${x.s}\t${x.m}`).join('\n');
          navigator.clipboard.writeText(tsv).then(() => {
            statusText.innerText = `📋 第${recordData.length}回 記録完了！（コピー済）`;
            statusText.style.color = '#2ecc71';
          });
        }
      }
    }
  }

  setInterval(checkResult, 500);
})();