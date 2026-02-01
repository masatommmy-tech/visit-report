/**
 * 訪問先報告アプリ - メインロジック
 */

// 設定のキー
const STORAGE_KEYS = {
  SCRIPT_URL: 'visitReport_scriptUrl',
  COMPANIES: 'visitReport_companies'
};

// DOM要素
const elements = {
  tabReport: document.getElementById('tab-report'),
  tabHistory: document.getElementById('tab-history'),
  reportSection: document.getElementById('report-section'),
  historySection: document.getElementById('history-section'),
  reportForm: document.getElementById('report-form'),
  company: document.getElementById('company'),
  date: document.getElementById('date'),
  reportContent: document.getElementById('report-content'),
  submitBtn: document.getElementById('submit-btn'),
  submitText: document.getElementById('submit-text'),
  submitSpinner: document.getElementById('submit-spinner'),
  monthSelect: document.getElementById('month-select'),
  historyEmpty: document.getElementById('history-empty'),
  historyItems: document.getElementById('history-items'),
  toast: document.getElementById('toast'),
  settingsModal: document.getElementById('settings-modal'),
  scriptUrl: document.getElementById('script-url'),
  companyList: document.getElementById('company-list'),
  openSettings: document.getElementById('open-settings'),
  saveSettings: document.getElementById('save-settings'),
  closeSettings: document.getElementById('close-settings'),
  testSubmit: document.getElementById('test-submit'),
  settingsBackdrop: document.getElementById('settings-backdrop'),
  setupGuideLink: document.getElementById('setup-guide-link')
};

// 初期化
function init() {
  // 今日の日付をセット
  elements.date.value = formatDateForInput(new Date());

  // 今月をセット
  const now = new Date();
  elements.monthSelect.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // 保存済みの設定を読み込み
  loadSettings();

  // イベントリスナー
  elements.tabReport.addEventListener('click', () => switchTab('report'));
  elements.tabHistory.addEventListener('click', () => switchTab('history'));
  elements.reportForm.addEventListener('submit', handleSubmit);
  elements.monthSelect.addEventListener('change', loadHistory);
  elements.openSettings.addEventListener('click', openSettings);
  elements.closeSettings.addEventListener('click', closeSettings);
  elements.settingsBackdrop.addEventListener('click', closeSettings);
  elements.saveSettings.addEventListener('click', saveSettings);
  elements.testSubmit.addEventListener('click', testSubmit);
  // 設定手順リンクは setup-guide.html へのリンク（target="_blank" で開く）

  // 初回ロード時に訪問先リストを更新
  updateCompanyDropdown();
}

// タブ切り替え
function switchTab(tab) {
  if (tab === 'report') {
    elements.reportSection.classList.remove('hidden');
    elements.historySection.classList.add('hidden');
    elements.tabReport.classList.add('bg-primary', 'text-white');
    elements.tabReport.classList.remove('text-slate-400');
    elements.tabHistory.classList.remove('bg-primary', 'text-white');
    elements.tabHistory.classList.add('text-slate-400');
  } else {
    elements.reportSection.classList.add('hidden');
    elements.historySection.classList.remove('hidden');
    elements.tabHistory.classList.add('bg-primary', 'text-white');
    elements.tabHistory.classList.remove('text-slate-400');
    elements.tabReport.classList.remove('bg-primary', 'text-white');
    elements.tabReport.classList.add('text-slate-400');
    loadHistory();
  }
}

// 日付をinput[type=date]用にフォーマット
function formatDateForInput(date) {
  return date.toISOString().split('T')[0];
}

// 設定の読み込み
function loadSettings() {
  const url = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
  const companies = localStorage.getItem(STORAGE_KEYS.COMPANIES);

  if (url) elements.scriptUrl.value = url;
  if (companies) elements.companyList.value = companies;
}

// 設定の保存
function saveSettings() {
  const url = elements.scriptUrl.value.trim();
  const companies = elements.companyList.value.trim();

  if (!url) {
    showToast('WebアプリURLを入力してください', 'error');
    return;
  }

  localStorage.setItem(STORAGE_KEYS.SCRIPT_URL, url);
  localStorage.setItem(STORAGE_KEYS.COMPANIES, companies);
  updateCompanyDropdown();
  closeSettings();
  showToast('設定を保存しました', 'success');
}

// 訪問先ドロップダウンを更新
function updateCompanyDropdown() {
  const companies = localStorage.getItem(STORAGE_KEYS.COMPANIES);
  const defaultCompanies = ['株式会社A', '株式会社B', '株式会社C', '株式会社D', '株式会社E', 'その他'];
  const list = companies
    ? companies.split('\n').map(s => s.trim()).filter(Boolean)
    : defaultCompanies;

  elements.company.innerHTML = '<option value="">選択してください</option>' +
    list.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// 設定モーダル
function openSettings() {
  elements.settingsModal.classList.remove('hidden');
}

function closeSettings() {
  elements.settingsModal.classList.add('hidden');
}

// 送信テスト：別タブで結果を確認
function testSubmit() {
  const scriptUrl = elements.scriptUrl.value.trim();
  if (!scriptUrl) {
    showToast('WebアプリURLを入力してください', 'error');
    return;
  }
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = scriptUrl;
  form.target = '_blank';
  form.style.display = 'none';
  [['action', 'append'], ['company', 'テスト会社'], ['date', '2025-02-01'], ['content', '接続テスト']].forEach(([name, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });
  document.body.appendChild(form);
  form.submit();
  form.remove();
  showToast('別タブで結果を確認してください', 'info');
}

// フォーム送信（Google Apps ScriptはCORS制限のため、iframe経由のform POSTを使用）
async function handleSubmit(e) {
  e.preventDefault();

  const scriptUrl = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
  if (!scriptUrl) {
    showToast('まず設定からWebアプリURLを入力してください', 'error');
    openSettings();
    return;
  }

  const company = elements.company.value;
  const date = elements.date.value;
  const content = elements.reportContent.value.trim();

  setLoading(true);

  // iframe経由でform POST（CORSを回避）
  const iframe = document.createElement('iframe');
  iframe.name = 'submit-frame';
  iframe.style.display = 'none';
  document.body.appendChild(iframe);

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = scriptUrl;
  form.target = 'submit-frame';

  const fields = [
    ['action', 'append'],
    ['company', company],
    ['date', date],
    ['content', content]
  ];

  fields.forEach(([name, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();

  // 送信完了後
  setTimeout(() => {
    form.remove();
    iframe.remove();
    setLoading(false);
    showToast('報告を送信しました', 'success');
    elements.reportContent.value = '';
  }, 1500);
}

function setLoading(loading) {
  elements.submitBtn.disabled = loading;
  elements.submitText.classList.toggle('hidden', loading);
  elements.submitSpinner.classList.toggle('hidden', !loading);
}

// 勤務表の読み込み（JSONPでCORSを回避）
function loadHistory() {
  const scriptUrl = localStorage.getItem(STORAGE_KEYS.SCRIPT_URL);
  const [year, month] = elements.monthSelect.value.split('-').map(Number);

  elements.historyEmpty.textContent = 'データを読み込んでいます...';
  elements.historyEmpty.classList.remove('hidden');
  elements.historyItems.classList.add('hidden');
  elements.historyItems.innerHTML = '';

  if (!scriptUrl) {
    elements.historyEmpty.textContent = '設定からWebアプリURLを入力してください';
    return;
  }

  const callbackName = 'visitReportCallback_' + Date.now();
  window[callbackName] = function(result) {
    delete window[callbackName];
    scriptTag.remove();

    const items = (result && result.data) || [];

    if (items.length === 0) {
      elements.historyEmpty.textContent = 'この月のデータはありません';
    } else {
      elements.historyEmpty.classList.add('hidden');
      elements.historyItems.classList.remove('hidden');
      elements.historyItems.innerHTML = items.map(item => `
        <div class="p-4 rounded-xl bg-slate-800 border border-slate-700">
          <div class="flex justify-between items-start mb-2">
            <span class="font-bold text-primary">${escapeHtml(item.company || '')}</span>
            <span class="text-sm text-slate-400">${escapeHtml(item.date || '')}</span>
          </div>
          <p class="text-slate-300 text-sm whitespace-pre-wrap">${escapeHtml(item.content || '')}</p>
        </div>
      `).join('');
    }
  };

  const url = `${scriptUrl}?action=get&year=${year}&month=${month}&callback=${callbackName}`;
  const scriptTag = document.createElement('script');
  scriptTag.src = url;
  scriptTag.onerror = () => {
    elements.historyEmpty.textContent = 'データの読み込みに失敗しました。URLを確認してください。';
  };
  document.body.appendChild(scriptTag);
}

// トースト通知
function showToast(message, type = 'info') {
  elements.toast.textContent = message;
  elements.toast.className = `fixed bottom-24 left-4 right-4 mx-auto max-w-sm px-4 py-3 rounded-xl
    shadow-xl transform translate-y-0 opacity-100 transition-all duration-300 z-50 pointer-events-none `;
  elements.toast.classList.add(
    type === 'success' ? 'bg-emerald-800 border-emerald-600' :
    type === 'error' ? 'bg-red-900/90 border-red-600' :
    'bg-slate-800 border-slate-600'
  );

  setTimeout(() => {
    elements.toast.classList.add('opacity-0', 'translate-y-20');
  }, 3000);
}

// PWA Service Worker登録
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js')
      .then(reg => console.log('SW registered'))
      .catch(err => console.warn('SW registration failed', err));
  });
}

init();
