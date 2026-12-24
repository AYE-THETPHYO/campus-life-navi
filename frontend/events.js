let allEvents = [];
// 月と棟のフィルターを両方保持する（'all' は絞り込みなし）
let currentFilter = { month: 'all', area: 'all' };
// 最後に出したフィルターのリクエスト番号（古いリクエストの結果で上書きしないため）
let filterRequestId = 0;

/**
 * HTMLエスケープ（XSS対策）
 * データベースの値をHTMLとして解釈させず、テキストとして表示するために使用する
 */
function escapeHtml(text) {
    if (text === null || text === undefined) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.toString().replace(/[&<>"']/g, m => map[m]);
}

// データベースから行事を読み込んで表示
async function loadEventsFromDatabase() {
    try {
        const events = await apiClient.getEvents();
        allEvents = events;
        displayEvents(events);
        console.log(`${events.length}件の行事を表示しました`);
    } catch (error) {
        console.error('行事の読み込みに失敗しました:', error);
        alert('行事の読み込みに失敗しました。サーバーが起動していることを確認してください。');
    }
}

// 行事を表示
function displayEvents(events) {
    const eventsGrid = document.getElementById('eventsGrid');

    if (!eventsGrid) {
        console.error('行事グリッド（eventsGrid）が見つかりません');
        return;
    }

    // 既存の内容をクリア
    eventsGrid.innerHTML = '';

    if (events.length === 0) {
        eventsGrid.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">該当する行事が見つかりませんでした</p>';
        return;
    }

    // 行事をHTML要素として追加
    events.forEach(event => {
        const eventElement = document.createElement('div');
        eventElement.className = 'event-item';
        eventElement.dataset.area = event.area;

        // バグ: 日付をパースせずにそのまま表示している
        const month = event.event_date;
        const day = '';

        // 棟名を日本語に変換
        const areaNames = {
            'bldg1': '1号館',
            'bldg2': '2号館',
            'bldg3': '3号館',
            'bldg4': '4号館',
            'bldg5': '5号館',
            'gym': '体育館',
            'ground': 'グラウンド',
            'hall': '学生ホール'
        };
        const areaDisplay = areaNames[event.area] || event.area;

        // データベースの値（行事名・場所・カテゴリ・説明）はエスケープしてからHTMLに挿入する
        eventElement.innerHTML = `
            <div class="event-date-box">
                <div class="event-month">${month}月</div>
                <div class="event-day">${day}</div>
            </div>
            <div class="event-info">
                <h3>${escapeHtml(event.event_name)}</h3>
                <div class="event-meta">
                    <span class="event-location">📍 ${escapeHtml(event.location)}</span>
                    <span class="event-area">${escapeHtml(areaDisplay)}</span>
                    <span class="event-category">${escapeHtml(event.category)}</span>
                </div>
                <p class="event-description">${escapeHtml(event.description)}</p>
            </div>
        `;

        eventsGrid.appendChild(eventElement);
    });
}

// 現在の月・棟フィルターの組み合わせに合わせて行事を取得して表示
async function applyFilters() {
    const { month, area } = currentFilter;
    const requestId = ++filterRequestId;

    let events;
    if (month !== 'all' && area !== 'all') {
        events = await apiClient.getEventsByMonthAndArea(month, area);
    } else if (month !== 'all') {
        events = await apiClient.getEventsByMonth(month);
    } else if (area !== 'all') {
        events = await apiClient.getEventsByArea(area);
    } else {
        events = await apiClient.getEvents();
    }

    // 待っている間に別のフィルターが選ばれていたら、古い結果は表示しない
    if (requestId !== filterRequestId) return;
    displayEvents(events);
}

// 月別フィルタリング（棟の選択はそのまま残す）
async function filterByMonth(month, clickedButton) {
    const monthButtons = document.querySelectorAll('#monthFilter .filter-btn');

    // 月別フィルターのボタンをアクティブに
    monthButtons.forEach(btn => btn.classList.remove('active'));
    if (clickedButton) {
        clickedButton.classList.add('active');
    }

    currentFilter.month = month;

    try {
        await applyFilters();
    } catch (error) {
        console.error('月別フィルターエラー:', error);
        alert('フィルター処理に失敗しました');
    }
}

// 棟別フィルタリング（月の選択はそのまま残す）
async function filterByArea(area, clickedButton) {
    const areaButtons = document.querySelectorAll('#areaFilter .filter-btn');

    // 棟別フィルターのボタンをアクティブに
    areaButtons.forEach(btn => btn.classList.remove('active'));
    if (clickedButton) {
        clickedButton.classList.add('active');
    }

    currentFilter.area = area;

    try {
        await applyFilters();
    } catch (error) {
        console.error('棟別フィルターエラー:', error);
        alert('フィルター処理に失敗しました');
    }
}

// 検索機能
async function searchEvents() {
    const searchInput = document.getElementById('searchInput');
    const keyword = searchInput.value.trim();
    const searchResultInfo = document.getElementById('searchResultInfo');

    if (!keyword) {
        searchResultInfo.textContent = 'キーワードを入力してください';
        return;
    }

    try {
        const results = await apiClient.searchEvents(keyword);
        displayEvents(results);
        // バグ: 検索結果件数が表示されない
        // searchResultInfo.textContent = `「${keyword}」の検索結果: ${results.length}件`;
    } catch (error) {
        console.error('検索エラー:', error);
        searchResultInfo.textContent = '検索に失敗しました';
    }
}

// 検索をクリア
function clearSearch() {
    const searchInput = document.getElementById('searchInput');
    const searchResultInfo = document.getElementById('searchResultInfo');

    searchInput.value = '';
    searchResultInfo.textContent = '';

    // フィルターの状態も「すべて」に戻す（ボタンの表示と合わせる）
    currentFilter = { month: 'all', area: 'all' };
    filterRequestId++;

    // 全行事を再読み込み
    loadEventsFromDatabase();

    // フィルターボタンをリセット
    const allButtons = document.querySelectorAll('.filter-btn');
    allButtons.forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.filter-btn')[0].classList.add('active');
    document.querySelectorAll('#areaFilter .filter-btn')[0].classList.add('active');
}

// ページ読み込み時に実行
window.addEventListener('DOMContentLoaded', () => {
    loadEventsFromDatabase();
});
