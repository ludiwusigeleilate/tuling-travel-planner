// static/js/planner.js — 路线规划器

/** @type {Array<{city_name:string, arrival_date:string, departure_date:string, lng:number|null, lat:number|null, notes:string, items:Array}>} */
let _citiesData = [];
let _editingPlanUuid = null;

function initPlanner() {
    _citiesData = [];
    _editingPlanUuid = null;
    document.getElementById('planTitle').value = '';
    document.getElementById('planDays').value = 3;
    document.getElementById('planPeople').value = 1;
    document.getElementById('planBudget').value = '';
    document.getElementById('cityList').innerHTML = '';
    document.getElementById('cityEmpty').style.display = 'block';
    document.getElementById('dailyPlanSection').style.display = 'none';
    document.getElementById('planCancelEditBtn').style.display = 'none';
    document.getElementById('plannerMapSection').style.display = 'none';
}

// ==================== 城市管理 ====================

function addCity(name, arrival, departure, lng, lat) {
    const container = document.getElementById('cityList');
    document.getElementById('cityEmpty').style.display = 'none';

    const idx = _citiesData.length;
    _citiesData.push({
        city_name: name || '',
        arrival_date: arrival || '',
        departure_date: departure || '',
        lng: lng || null,
        lat: lat || null,
        notes: '',
        items: []
    });

    const card = document.createElement('div');
    card.className = 'planner-city-card';
    card.id = `cityCard_${idx}`;
    card.innerHTML = `
        <div class="city-row">
            <i class="fas fa-city" style="color:#667eea;"></i>
            <input type="text" class="city-name-input" placeholder="城市名（如：北京）" value="${escapeHtml(name)}"
                   oninput="updateCityData(${idx}, 'city_name', this.value)">
            <span style="font-size:12px;color:var(--color-muted);">到达</span>
            <input type="date" class="city-date-input" value="${arrival}"
                   onchange="updateCityData(${idx}, 'arrival_date', this.value); autoFillDays();">
            <span style="font-size:12px;color:var(--color-muted);">离开</span>
            <input type="date" class="city-date-input" value="${departure}"
                   onchange="updateCityData(${idx}, 'departure_date', this.value); autoFillDays();">
            <div class="city-actions">
                <button onclick="moveCity(${idx}, -1)" title="上移"><i class="fas fa-chevron-up"></i></button>
                <button onclick="moveCity(${idx}, 1)" title="下移"><i class="fas fa-chevron-down"></i></button>
                <button class="btn-del" onclick="removeCity(${idx})" title="删除"><i class="fas fa-trash-alt"></i></button>
            </div>
        </div>
    `;
    container.appendChild(card);
    renderDailyPlan();
    renderPlannerMap();
}

function updateCityData(idx, field, value) {
    if (_citiesData[idx]) {
        _citiesData[idx][field] = value;
        if (field === 'city_name' && value && value.length >= 2 && !_citiesData[idx].lng) {
            _geocodeDebounced(idx, value);
        }
    }
}

function removeCity(idx) {
    if (!confirm('确定要删除这个城市吗？')) return;
    _citiesData.splice(idx, 1);
    renderCities();
    renderDailyPlan();
    renderPlannerMap();
    if (_citiesData.length === 0) {
        document.getElementById('cityEmpty').style.display = 'block';
        document.getElementById('dailyPlanSection').style.display = 'none';
    }
}

function moveCity(idx, dir) {
    const newIdx = idx + dir;
    if (newIdx < 0 || newIdx >= _citiesData.length) return;
    [_citiesData[idx], _citiesData[newIdx]] = [_citiesData[newIdx], _citiesData[idx]];
    renderCities();
    renderDailyPlan();
    renderPlannerMap();
}

function renderCities() {
    const container = document.getElementById('cityList');
    container.innerHTML = '';
    _citiesData.forEach((city, i) => {
        const card = document.createElement('div');
        card.className = 'planner-city-card';
        card.id = `cityCard_${i}`;
        card.innerHTML = `
            <div class="city-row">
                <i class="fas fa-city" style="color:#667eea;"></i>
                <input type="text" class="city-name-input" placeholder="城市名（如：北京）" value="${escapeHtml(city.city_name)}"
                       oninput="updateCityData(${i}, 'city_name', this.value)">
                <span style="font-size:12px;color:var(--color-muted);">到达</span>
                <input type="date" class="city-date-input" value="${city.arrival_date}"
                       onchange="updateCityData(${i}, 'arrival_date', this.value); autoFillDays();">
                <span style="font-size:12px;color:var(--color-muted);">离开</span>
                <input type="date" class="city-date-input" value="${city.departure_date}"
                       onchange="updateCityData(${i}, 'departure_date', this.value); autoFillDays();">
                <div class="city-actions">
                    <button onclick="moveCity(${i}, -1)" title="上移"><i class="fas fa-chevron-up"></i></button>
                    <button onclick="moveCity(${i}, 1)" title="下移"><i class="fas fa-chevron-down"></i></button>
                    <button class="btn-del" onclick="removeCity(${i})" title="删除"><i class="fas fa-trash-alt"></i></button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

// ==================== 路线地图 ====================

let _plannerMapVisible = true;

function renderPlannerMap() {
    const points = _citiesData
        .filter(c => c.lng && c.lat)
        .map((c, i) => ({ name: c.city_name || `城市${i+1}`, lng: parseFloat(c.lng), lat: parseFloat(c.lat) }));
    const section = document.getElementById('plannerMapSection');
    if (!section) return;
    if (points.length === 0) {
        section.style.display = 'none';
        return;
    }
    section.style.display = 'block';
    if (_plannerMapVisible) {
        drawCompactMap(points, 'plannerMapContainer');
    }
}

function togglePlannerMap() {
    _plannerMapVisible = !_plannerMapVisible;
    const container = document.getElementById('plannerMapContainer');
    const btn = document.querySelector('#plannerMapSection .btn-outline');
    if (_plannerMapVisible) {
        container.style.display = 'block';
        btn.innerHTML = '<i class="fas fa-eye-slash"></i> 收起';
        renderPlannerMap();
    } else {
        container.style.display = 'none';
        btn.innerHTML = '<i class="fas fa-eye"></i> 展开';
    }
}

const _geocodeDebounced = debounce(function(idx, name) {
    if (!name || !_citiesData[idx]) return;
    if (_citiesData[idx].lng) return; // already has coordinates
    geocodeCityName(name, function(err, result) {
        if (!err && result && _citiesData[idx]) {
            _citiesData[idx].lng = result.lng;
            _citiesData[idx].lat = result.lat;
            renderPlannerMap();
        }
    });
}, 800);

// ==================== 自动计算天数 ====================

function autoFillDays() {
    // 从日期计算总天数
    let maxDays = 0;
    _citiesData.forEach(city => {
        if (city.arrival_date && city.departure_date) {
            const a = new Date(city.arrival_date);
            const d = new Date(city.departure_date);
            const days = Math.ceil((d - a) / (1000 * 60 * 60 * 24));
            if (days > maxDays) maxDays = days;
            // 逐个城市累加天数到总天数
        }
    });
    if (maxDays > 0) {
        document.getElementById('planDays').value = maxDays;
    }
    renderDailyPlan();
}

// ==================== 每日行程管理 ====================

function renderDailyPlan() {
    const container = document.getElementById('dailyPlanContainer');
    if (_citiesData.length === 0) {
        document.getElementById('dailyPlanSection').style.display = 'none';
        return;
    }
    document.getElementById('dailyPlanSection').style.display = 'block';

    let html = '';
    _citiesData.forEach((city, ci) => {
        const cityDays = city.arrival_date && city.departure_date
            ? Math.max(1, Math.ceil((new Date(city.departure_date) - new Date(city.arrival_date)) / (1000 * 60 * 60 * 24)))
            : 1;

        for (let d = 1; d <= cityDays; d++) {
            const dayItems = city.items.filter(item => item.day === d);
            html += `
                <div class="planner-day-card">
                    <div class="planner-day-header">
                        <span>
                            <i class="fas fa-map-pin day-city-icon"></i> ${escapeHtml(city.city_name)} · 第${d}天
                            ${city.arrival_date ? `<span style="font-weight:400;color:var(--color-muted);font-size:11px;margin-left:6px;">${city.arrival_date}</span>` : ''}
                        </span>
                        <button class="day-add-btn" onclick="showAddItemDialog(${ci}, ${d})">
                            <i class="fas fa-plus"></i> 添加
                        </button>
                    </div>
                    <div id="dayItems_${ci}_${d}">
                        ${dayItems.length === 0 ? '<div class="planner-day-empty">暂无安排，点击「添加」加入景点或活动</div>' : ''}
                        ${dayItems.map((item, ii) => `
                            <div class="planner-day-item">
                                <i class="fas fa-map-marker-alt item-icon"></i>
                                <span class="item-name">${escapeHtml(item.poi_name)}</span>
                                ${item.poi_address ? `<span class="item-address">${escapeHtml(item.poi_address)}</span>` : ''}
                                <button class="item-del-btn" onclick="removePlanItem(${ci}, ${d}, ${ii})"><i class="fas fa-times"></i></button>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
    });
    container.innerHTML = html;
}

function addPlanItem(cityIdx, dayNum, poiName, poiAddress, poiLng, poiLat) {
    if (!_citiesData[cityIdx]) return;
    _citiesData[cityIdx].items.push({
        day: dayNum,
        poi_name: poiName,
        poi_address: poiAddress || '',
        poi_lng: poiLng || null,
        poi_lat: poiLat || null
    });
    renderDailyPlan();
}

function removePlanItem(cityIdx, dayNum, itemIdx) {
    const city = _citiesData[cityIdx];
    if (!city) return;
    const idx = city.items.findIndex(item => item.day === dayNum);
    if (idx === -1) return;
    // Find the specific item by iterating
    const dayItems = city.items.filter(item => item.day === dayNum);
    if (itemIdx >= 0 && itemIdx < dayItems.length) {
        const actualIdx = city.items.indexOf(dayItems[itemIdx]);
        city.items.splice(actualIdx, 1);
    }
    renderDailyPlan();
}

// ==================== 添加项目对话框 ====================

let _addItemContext = null;

function showAddItemDialog(cityIdx, dayNum) {
    _addItemContext = { cityIdx, dayNum };
    document.getElementById('addItemName').value = '';
    document.getElementById('addItemAddress').value = '';
    showModal('addItemModal');
}

function confirmManualAdd() {
    const name = document.getElementById('addItemName').value.trim();
    if (!name) return showToast('请输入名称', true);
    const address = document.getElementById('addItemAddress').value.trim();
    if (_addItemContext) {
        addPlanItem(_addItemContext.cityIdx, _addItemContext.dayNum, name, address);
        _addItemContext = null;
    }
    closeModal('addItemModal');
}

// ==================== 景点搜索弹窗 ====================

let _selectedPickerCityIdx = 0;
let _pickerCategory = '';
let _pickerPendingItem = null;

function searchSceneryForPlan() {
    if (_citiesData.length === 0) {
        showToast('请先添加城市', true);
        return;
    }
    document.getElementById('pickerKeyword').value = '';
    document.getElementById('pickerCity').value = '';
    document.getElementById('pickerResults').innerHTML = '<div style="text-align:center;padding:30px;color:var(--color-muted);font-size:13px;">输入关键词搜索景点</div>';
    document.getElementById('pickerDaySelector').style.display = 'none';
    showModal('sceneryPickerModal');
}

function setPickerCategory(btn) {
    document.querySelectorAll('.picker-cat-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    _pickerCategory = btn.dataset.category || '';
    const keyword = document.getElementById('pickerKeyword').value.trim();
    if (keyword || _pickerCategory) doPickerSearch();
}

async function doPickerSearch() {
    const keyword = document.getElementById('pickerKeyword').value.trim();
    const city = document.getElementById('pickerCity').value.trim();
    if (!keyword && !city && !_pickerCategory) return showToast('请输入关键词或城市', true);

    const results = document.getElementById('pickerResults');
    results.innerHTML = '<div style="text-align:center;padding:30px;"><div class="loading-spinner"></div></div>';
    document.getElementById('pickerDaySelector').style.display = 'none';

    let searchKeyword = keyword;
    if (_pickerCategory && !keyword) searchKeyword = _pickerCategory;
    else if (_pickerCategory) searchKeyword = keyword + ' ' + _pickerCategory;

    let url = `/api/scenery/search?page=1&offset=30`;
    if (searchKeyword) url += `&keyword=${encodeURIComponent(searchKeyword)}`;
    if (city) url += `&city=${encodeURIComponent(city)}`;
    if (!searchKeyword && !city) url += `&keyword=景点`;

    try {
        const res = await fetch(url);
        const data = await res.json();
        if (!data.success || !data.scenery || data.scenery.length === 0) {
            results.innerHTML = '<div style="text-align:center;padding:30px;color:var(--color-muted);font-size:13px;">未找到景点</div>';
            return;
        }
        results.innerHTML = data.scenery.map(item => {
            const itemName = escapeHtml(item.name);
            const itemAddr = escapeHtml(item.address || item.cityname || '');
            const rating = item.rating ? `★${item.rating}` : '';
            const tag = item.tag ? escapeHtml(item.tag) : '';
            return `
                <div class="picker-result-item" style="cursor:pointer;" onclick="showPickerDaySelector('${itemName}', '${escapeHtml(item.address || '')}', ${item.lng || 'null'}, ${item.lat || 'null'})">
                    <div class="picker-info">
                        <div class="picker-name">${itemName}</div>
                        <div class="picker-meta">${itemAddr} ${rating ? '· '+rating : ''}</div>
                        ${tag ? `<span style="font-size:10px;color:var(--color-muted);background:var(--color-surface-soft);padding:1px 6px;border-radius:4px;">${tag}</span>` : ''}
                    </div>
                    <span class="picker-hint" style="color:#667eea;"><i class="fas fa-plus-circle"></i> 添加</span>
                </div>
            `;
        }).join('');
    } catch (e) {
        results.innerHTML = `<div style="text-align:center;padding:30px;color:#c13515;font-size:13px;">搜索失败：${e.message}</div>`;
    }
}

function showPickerDaySelector(name, address, lng, lat) {
    _pickerPendingItem = { name, address, lng, lat };
    document.getElementById('pickerSelectedItemName').textContent = name;
    const container = document.getElementById('pickerCityDayOptions');
    container.innerHTML = _citiesData.map((city, ci) => {
        if (!city.city_name) return '';
        const cityDays = city.arrival_date && city.departure_date
            ? Math.max(1, Math.ceil((new Date(city.departure_date) - new Date(city.arrival_date)) / (1000 * 60 * 60 * 24)))
            : 1;
        const dayOptions = [];
        for (let d = 1; d <= cityDays; d++) {
            dayOptions.push(`
                <label style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border:1px solid var(--color-hairline);border-radius:6px;cursor:pointer;font-size:12px;">
                    <input type="checkbox" class="picker-day-cb" data-city="${ci}" data-day="${d}">
                    第${d}天
                </label>
            `);
        }
        return `
            <div style="margin-bottom:6px;">
                <div style="font-size:12px;font-weight:500;margin-bottom:4px;color:var(--color-muted);">${escapeHtml(city.city_name)}</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">${dayOptions.join('')}</div>
            </div>
        `;
    }).join('');
    document.getElementById('pickerDaySelector').style.display = 'block';
    // Scroll to the day selector
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function confirmPickerAdd() {
    if (!_pickerPendingItem) return;
    const checkedBoxes = document.querySelectorAll('.picker-day-cb:checked');
    if (checkedBoxes.length === 0) return showToast('请选择至少一个日期', true);
    let count = 0;
    checkedBoxes.forEach(cb => {
        const cityIdx = parseInt(cb.dataset.city);
        const day = parseInt(cb.dataset.day);
        if (!isNaN(cityIdx) && !isNaN(day)) {
            addPlanItem(cityIdx, day, _pickerPendingItem.name, _pickerPendingItem.address, _pickerPendingItem.lng, _pickerPendingItem.lat);
            count++;
        }
    });
    showToast(`已添加「${_pickerPendingItem.name}」到 ${count} 个日程`);
    _pickerPendingItem = null;
    document.getElementById('pickerDaySelector').style.display = 'none';
}

function cancelPickerAdd() {
    _pickerPendingItem = null;
    document.getElementById('pickerDaySelector').style.display = 'none';
}

// ==================== 保存行程 ====================

async function savePlan() {
    const title = document.getElementById('planTitle').value.trim();
    if (!title) return showToast('请填写行程标题', true);
    if (_citiesData.length === 0) return showToast('请至少添加一个城市', true);

    const hasEmptyCity = _citiesData.some(c => !c.city_name.trim());
    if (hasEmptyCity) return showToast('请填写所有城市名称', true);

    const days = parseInt(document.getElementById('planDays').value) || 1;
    const people = parseInt(document.getElementById('planPeople').value) || 1;
    const budget = parseFloat(document.getElementById('planBudget').value) || null;

    const btn = document.querySelector('#plannerPanel .btn-primary');
    const origText = btn.innerHTML;
    btn.innerHTML = '<span class="loading-spinner" style="width:16px;height:16px;border-width:2px;"></span> 保存中...';
    btn.disabled = true;

    try {
        let planUuid = _editingPlanUuid;

        if (!planUuid) {
            // 创建新行程
            const createRes = await fetch('/api/plan/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, days, people, budget })
            });
            const createData = await createRes.json();
            if (!createData.success) throw new Error(createData.message);
            planUuid = createData.plan_uuid;
        }

        // 组装城市和项目数据
        const cities = _citiesData.map(c => ({
            city_name: c.city_name,
            lng: c.lng,
            lat: c.lat,
            arrival_date: c.arrival_date || null,
            departure_date: c.departure_date || null,
            notes: c.notes || ''
        }));

        // 构建 items，每个 item 带上 city_name 以便后端映射
        const items = [];
        _citiesData.forEach((city, ci) => {
            city.items.forEach(item => {
                items.push({
                    city_name: city.city_name,
                    day_number: item.day,
                    order_in_day: 0,
                    poi_name: item.poi_name,
                    poi_address: item.poi_address || '',
                    poi_lng: item.poi_lng,
                    poi_lat: item.poi_lat,
                    poi_type: '',
                    notes: ''
                });
            });
        });

        const saveRes = await fetch(`/api/plan/${planUuid}/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, days, people, budget, cities, items })
        });
        const saveData = await saveRes.json();
        if (!saveData.success) throw new Error(saveData.message);

        showToast('行程已保存！');
        initPlanner();
    } catch (e) {
        showToast('保存失败：' + e.message, true);
    } finally {
        btn.innerHTML = origText;
        btn.disabled = false;
    }
}

// ==================== AI 优化 ====================

async function optimizePlannerPlan() {
    const title = document.getElementById('planTitle').value.trim();
    if (!title) return showToast('请先填写行程标题', true);
    if (_citiesData.length === 0) return showToast('请至少添加一个城市', true);
    if (_citiesData.some(c => !c.city_name.trim())) return showToast('请填写所有城市名称', true);

    showToast('正在保存行程...');

    try {
        let planUuid = _editingPlanUuid;
        const days = parseInt(document.getElementById('planDays').value) || 1;
        const people = parseInt(document.getElementById('planPeople').value) || 1;
        const budget = parseFloat(document.getElementById('planBudget').value) || null;

        if (!planUuid) {
            const createRes = await fetch('/api/plan/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, days, people, budget })
            });
            const createData = await createRes.json();
            if (!createData.success) throw new Error(createData.message);
            planUuid = createData.plan_uuid;
        }

        const cities = _citiesData.map(c => ({
            city_name: c.city_name, lng: c.lng, lat: c.lat,
            arrival_date: c.arrival_date || null, departure_date: c.departure_date || null, notes: c.notes || ''
        }));
        const items = [];
        _citiesData.forEach((city, ci) => {
            city.items.forEach(item => {
                items.push({
                    city_name: city.city_name, day_number: item.day, order_in_day: 0,
                    poi_name: item.poi_name, poi_address: item.poi_address || '',
                    poi_lng: item.poi_lng, poi_lat: item.poi_lat, poi_type: '', notes: ''
                });
            });
        });

        const saveRes = await fetch(`/api/plan/${planUuid}/save`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title, days, people, budget, cities, items })
        });
        const saveData = await saveRes.json();
        if (!saveData.success) throw new Error(saveData.message);

        _currentSharePlanId = planUuid;
        showOptimizeModal();
    } catch (e) {
        showToast('保存失败：' + e.message, true);
    }
}

// ==================== 编辑行程 ====================

async function loadPlanForEdit(planUuid) {
    try {
        const res = await fetch(`/api/plan/${planUuid}/edit`);
        const data = await res.json();
        if (!data.success) return showToast(data.message, true);

        // 跳转到路线规划面板
        showPanel('planner');
        initPlanner();
        _editingPlanUuid = planUuid;

        document.getElementById('planTitle').value = data.plan.title;
        document.getElementById('planDays').value = data.plan.days;
        document.getElementById('planPeople').value = data.plan.people;
        document.getElementById('planBudget').value = data.plan.budget;
        document.getElementById('planCancelEditBtn').style.display = 'inline-block';

        // 加载城市
        data.cities.forEach(c => {
            addCity(c.city_name, c.arrival_date || '', c.departure_date || '', c.lng, c.lat);
        });

        // 加载项目
        data.items.forEach(item => {
            const cityIdx = _citiesData.findIndex(c => c.city_name === item.city_name);
            if (cityIdx >= 0) {
                _citiesData[cityIdx].items.push({
                    day: item.day_number,
                    poi_name: item.poi_name,
                    poi_address: item.poi_address,
                    poi_lng: item.poi_lng,
                    poi_lat: item.poi_lat
                });
            }
        });
        renderDailyPlan();
        showToast('已加载行程，编辑后保存将另存为新版');
    } catch (e) {
        showToast('加载失败：' + e.message, true);
    }
}

function cancelEdit() {
    if (!confirm('取消编辑将丢失未保存的更改，确定吗？')) return;
    _editingPlanUuid = null;
    initPlanner();
    showToast('已取消编辑');
}

// ==================== 从行程详情编辑 ====================

async function editCurrentPlan() {
    const planId = _currentSharePlanId;
    if (!planId) return showToast('请先打开一个行程', true);
    // 先复制一份为新版，再编辑新版
    try {
        const res = await fetch(`/api/plan/${planId}/duplicate`, { method: 'POST' });
        const data = await res.json();
        if (!data.success) return showToast(data.message, true);
        closeModal('travelDetailModal');
        await loadPlanForEdit(data.plan_uuid);
    } catch (e) {
        showToast('创建编辑版失败：' + e.message, true);
    }
}
