/* Public telemetry only. No account credentials or browser-side write access. */
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format = (value, decimals = 0) => typeof value === 'number' && Number.isFinite(value)
  ? new Intl.NumberFormat('vi-VN', {maximumFractionDigits: decimals}).format(value).replace(/\./g, '\u202f') : '—';
const compact = value => typeof value === 'number' ? value >= 1000 ? `${format(value / 1000, 2)}k` : format(value, 2) : '—';
const percent = value => `${Math.max(0, Math.min(100, value || 0))}%`;
const age = value => { const sec = (Date.now() - Date.parse(value)) / 1000; return !Number.isFinite(sec) ? '—' : sec < 60 ? 'Vừa xong' : sec < 3600 ? `${Math.floor(sec / 60)} phút trước` : sec < 86400 ? `${Math.floor(sec / 3600)} giờ trước` : new Date(value).toLocaleString('vi-VN'); };
const names = {T1_WOOD:'Gỗ T1', T2_WOOD:'Gỗ T2', T1_ROCK:'Đá T1', T2_ROCK:'Đá T2', T2_ORE:'Quặng T2', T2_HIDE:'Da T2', T2_FIBER:'Sợi T2', T2_BAG:'Bag T2', T3_MOUNT_OX:'Trâu T3', T1_2H_TOOL_AXE:'Rìu T1', T1_2H_TOOL_PICK:'Cuốc T1', T1_2H_TOOL_SICKLE:'Liềm T1', EQUIPMENT:'trang bị'};
const phases = {'first-steps':'Làm quen trên bãi biển',lighthouse:'Hải đăng',resources:'Thu thập nguyên liệu',forge:'Rèn kiếm','first-combat':'Chiến đấu đầu tiên','first-exit':'Rời đảo đầu','accept-offer':'Nhận nhiệm vụ',captain:'Gặp thuyền trưởng',market:'Mua và cưỡi lừa',tools:'Chế tạo dụng cụ','forest-enter':'Vào khu rừng','forest-gather':'Thu gỗ và da','forest-leave':'Rời khu rừng','forest-turn-in':'Trả quest khu rừng','mountain-enter':'Vào vùng núi','mountain-gather':'Thu quặng và sợi','mountain-leave':'Rời vùng núi','mountain-turn-in':'Trả quest vùng núi',refine:'Tinh luyện nguyên liệu','camp-enter':'Vào trại địch','camp-combat':'Chiến đấu tại trại','camp-scout':'Khám phá trại','camp-leave':'Rời trại','camp-turn-in':'Trả quest trại','bow-enter':'Tìm nguyên liệu cung','bow-gather':'Thu nguyên liệu cung','bow-craft':'Chế tạo cung',gear:'Trang bị giáp','finale-enter':'Vào trận cuối','finale-scout':'Khám phá trận cuối','finale-combat':'Chiến đấu cuối','finale-turn-in':'Trả quest cuối',journey:'Đi Forest Cross','verify-exit':'Xác nhận hoàn tất','gather-resources':'Thu thập tài nguyên','return-city-to-sell':'Về thành để bán','sell-and-equip':'Bán nguyên liệu, trang bị','leave-city-to-gather':'Rời thành để gather'};
const states = {running:'Đang chạy',attention:'Cần kiểm tra',waiting:'Chờ lượt tiếp',complete:'Xong tutorial',disabled:'Đã tắt'};
phases['replace-worn-tools'] = 'Thay dụng cụ mòn';
phases['repair-worn-tools'] = 'Sửa dụng cụ mòn';
let snapshot, filter = 'all', busy = false, config = {dataUrl:'stats.json',refreshSeconds:60};

function graph(id, values, large = false) {
  const el = $(id), width = large ? 560 : 240, height = large ? 128 : 36;
  if (!values.length) { el.innerHTML = ''; return; }
  const min = Math.min(...values), max = Math.max(...values), span = Math.max(1, max - min);
  const points = values.map((v, i) => [4 + i * (width - 8) / Math.max(1, values.length - 1), height - 8 - (v - min) / span * (height - 20)]);
  const line = points.map(p => p.join(',')).join(' ');
  el.innerHTML = `${large ? [22,64,106].map(y => `<path d="M0 ${y}H560" class="chart-grid"/>`).join('') : ''}<polygon points="${points[0][0]},${height} ${line} ${points.at(-1)[0]},${height}" class="chart-fill"/><polyline points="${line}" class="chart-line"/>${large ? `<circle cx="${points.at(-1)[0]}" cy="${points.at(-1)[1]}" r="4" class="chart-dot"/>` : ''}`;
}

function renderAccounts() {
  if (!snapshot) return;
  const rows = snapshot.tutorials.filter(r => filter === 'all' || r.state === filter);
  $('accounts').innerHTML = rows.length ? rows.map(row => `<tr><td><span class="avatar">${esc(row.id.slice(-2))}</span><b>Guest ${esc(row.id.slice(-2))}</b></td><td><span class="pill ${esc(row.state)}"><i></i>${esc(row.state === 'running' && row.role === 'gather' && row.phase === 'gather-resources' ? 'Đang gather' : states[row.state])}</span></td><td><span class="quest">${row.complete ? 'Đã xong tutorial · Gather' : row.quest ? `Q${format(row.quest)}${row.step !== null ? ` · bước ${format(row.step)}` : ''}` : '—'}</span><span class="task">${esc(phases[row.phase] || 'Chờ trạng thái mới')}</span>${row.error ? `<span class="row-error">${esc(row.state === 'running' ? 'Lần trước: ' : '')}${esc(row.error)}</span>` : ''}</td><td>${esc(row.location)}</td><td><span class="health-text">${format(row.health)} <span>/ ${format(row.maxHealth)}</span></span><div class="progress table-hp"><span style="width:${percent(100 * row.health / row.maxHealth)}"></span></div></td><td class="muted small" title="${esc(row.observedAt)}">${esc(age(row.observedAt))}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">Không có acc trong nhóm này.</td></tr>';
  $('accounts-summary').textContent = `Hiển thị ${rows.length} / ${snapshot.tutorials.length} acc · ${snapshot.fleet.completedTutorials} đã xong tutorial`;
  $('attention-count').textContent = snapshot.fleet.attentionCount || '';
}

function render(data) {
  snapshot = data;
  const g = data.gatherer, f = data.fleet, ox = data.ox, balance = data.balanceHistory;
  $('silver').textContent = compact(g.silver);
  $('silver-exact').textContent = `${format(g.silver, 3)} silver · số dư server`;
  $('in-bag').textContent = format(g.materialCount);
  $('total-gathered').textContent = `${format(data.gather.totalItems)} đã hái · ${format(data.gather.harvests)} lần xác nhận`;
  $('material-mini').innerHTML = Object.entries(g.materials).filter(([,n]) => n > 0).slice(0,3).map(([name,n]) => `<span>${esc(names[name])} <b>${format(n)}</b></span>`).join('');
  $('tutorial-total').innerHTML = `${format(f.completedTutorials)}<small> / ${format(f.tutorialCount)}</small>`;
  $('tutorial-progress').style.width = percent(f.completedTutorials * 100 / f.tutorialCount);
  $('wave-number').innerHTML = `<small>#</small>${format(f.activeWave || f.latestWave)}`;
  $('wave-detail').textContent = f.state === 'running' ? `Đã chốt ${f.finishedInWave} / ${f.activeAccounts} acc trong lượt này` : `${f.latestOverlap} phiên trùng thời gian ở lượt gần nhất`;
  $('wave-dots').innerHTML = Array.from({length:11}, (_,i) => `<i class="${i < (f.state === 'running' ? f.finishedInWave : f.latestOverlap) ? 'filled' : ''}"></i>`).join('');
  $('last-observed').textContent = age(data.observedAt);
  $('runner-state').textContent = f.state === 'running' ? `Đang chạy · #${f.activeWave}` : f.state === 'starting' ? 'Đang khởi động' : 'Đã dừng · chờ lượt mới';
  $('runner-state').className = `pill ${f.state === 'idle' ? 'waiting' : 'running'}`;
  $('gather-status').textContent = states[g.state]; $('gather-status').className = `pill ${g.state}`;
  $('gather-location').textContent = g.location;
  $('gather-task').textContent = phases[g.phase] || 'Chờ dữ liệu';
  $('hp-text').textContent = `${format(g.health)} / ${format(g.maxHealth)}`;
  $('hp-progress').style.width = percent(g.health * 100 / g.maxHealth);
  $('bag-state').textContent = g.bagEquipped ? 'Đã trang bị' : 'Chưa trang bị';
  $('mount-state').textContent = g.mount === 'ox' ? 'Trâu T3' : g.mount === 'mule' ? 'Lừa tutorial' : 'Chưa xác nhận';
  $('ox-percent').textContent = ox.progress === null ? '—' : `${format(ox.progress * 100, 2)}%`;
  $('ox-progress').style.width = percent(ox.progress * 100);
  $('ox-state').textContent = ox.purchased ? 'Đã mua' : ox.unlocked ? 'Đã mở khóa · chờ mua' : `Cần mốc ${format(ox.requiredFame)} fame`;
  $('load-state').textContent = data.gather.backpackKg === null ? 'Tải chở: chờ quan sát' : `${format(data.gather.backpackKg, 2)} kg trong túi · về bán ở ${format(data.gather.returnAtKg, 1)} kg`;
  $('gather-error').textContent = g.error || '';
  $('sold-net').textContent = `+${format(data.economy.soldNet, 2)}`;
  $('equipment-cost').textContent = `−${format(data.economy.equipmentCost, 2)}`;
  graph('silver-spark', balance.map(r => r.silver)); graph('balance-chart', balance.map(r => r.silver), true);
  $('chart-start').textContent = balance.length ? `Lượt #${balance[0].wave}` : 'Chưa có lịch sử';
  $('chart-end').textContent = balance.length ? `Lượt #${balance.at(-1).wave}` : '';
  $('materials').innerHTML = Object.entries(g.materials).filter(([,n]) => n > 0).map(([name,n]) => `<div class="material-row"><span class="resource-icon ${name.includes('WOOD') ? 'wood' : name.includes('ROCK') ? 'rock' : ''}">${name.includes('WOOD') ? '❯' : '◆'}</span><span>${esc(names[name])}<small>Nguyên liệu thô</small></span><b>${format(n)}</b></div>`).join('') || '<div class="empty">Chưa có nguyên liệu trong túi.</div>';
  $('transactions').innerHTML = [...data.transactions].reverse().slice(0,6).map(r => `<div class="transaction"><span class="transaction-icon ${r.kind}">${r.kind === 'sale' ? '↗' : '↙'}</span><div><b>${r.kind === 'sale' ? 'Bán' : 'Mua'} ${format(r.quantity)} ${esc(names[r.item] || 'nguyên liệu')}</b><span>${esc(age(r.at))}</span></div><strong class="${r.kind}">${r.kind === 'sale' ? '+' : '−'}${format(r.silver, 2)}</strong></div>`).join('') || '<div class="empty">Chưa có giao dịch xác nhận.</div>';
  $('sale-visits').textContent = `${data.economy.saleVisits} lượt về bán`;
  if ($('skill-progress')) {
    const skills = data.skills;
    $('bow-skill-state').textContent = !skills?.observed ? 'Chờ quan sát' : skills.bowQSelected ? 'Cung: đã chọn kỹ năng Q' : 'Cung: chờ xác nhận kỹ năng Q';
    $('skill-progress').innerHTML = skills?.nodes?.length ? skills.nodes.map(row => `<div class="material-row"><span class="resource-icon">◇</span><span>${esc(row.name)}<small>${row.unlocked ? 'Đã mở khóa' : row.autoLearn ? 'Đang tự học' : 'Tích fame'}</small></span><b>${row.unlocked ? '✓' : row.progress === null ? '—' : `${format(100 * row.progress, 2)}%`}</b></div>`).join('') : '<div class="empty">Chưa có biên nhận kỹ năng.</div>';
  }
  const stale = Date.now() - Date.parse(data.publishedAt) > 10 * 60 * 1000;
  $('sync-status').innerHTML = `<i></i>${stale ? 'Dữ liệu cũ' : 'Đã đồng bộ'}`; $('sync-status').classList.toggle('stale', stale);
  $('publication-status').textContent = `Bản dữ liệu ${age(data.publishedAt).toLowerCase()} · kiểm tra mỗi 60 giây · có thể trễ vài phút`;
  renderAccounts();
}

async function refresh() {
  if (busy) return; busy = true; $('refresh').classList.add('loading');
  try {
    const url = new URL(config.dataUrl, location.href); url.searchParams.set('v', Date.now());
    const response = await fetch(url, {cache:'no-store',signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('data_unavailable');
    const data = await response.json();
    if (data.schema !== 1 || !Array.isArray(data.tutorials) || !data.gatherer || !data.fleet) throw new Error('invalid_snapshot');
    render(data); $('connection-error').hidden = true;
  } catch {
    $('sync-status').innerHTML = '<i></i>Chưa lấy được bản mới'; $('sync-status').classList.add('stale');
    $('connection-error').textContent = 'Chưa kết nối được nguồn tiến độ. Trang giữ số liệu gần nhất và sẽ tự thử lại.'; $('connection-error').hidden = false;
  } finally { busy = false; $('refresh').classList.remove('loading'); }
}

document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => { filter = button.dataset.filter; document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active',b === button)); renderAccounts(); }));
$('refresh').addEventListener('click',refresh);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
(async () => { try { const r = await fetch('config.json', {cache:'no-store'}); if (r.ok) config = {...config,...await r.json()}; } catch {} await refresh(); setInterval(refresh, Math.max(30, Number(config.refreshSeconds) || 60) * 1000); setInterval(() => { if (snapshot) render(snapshot); }, 30000); })();
