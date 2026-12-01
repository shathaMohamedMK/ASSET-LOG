/* CONFIG / STATE  */
let SCRIPT_URL = '';
try{ SCRIPT_URL = localStorage.getItem('assetlog-script-url') || ''; }catch(e){ SCRIPT_URL = ''; }
let DEMO_MODE = false;
try{ DEMO_MODE = localStorage.getItem('assetlog-demo-mode') === 'true'; }catch(e){ DEMO_MODE = false; }
let DB = { devices: [], employees: [], maintenance: [] };
let connected = false;

/* LOGIN GATE */
function checkLoginState(){
  let loggedInAs = '';
  try{ loggedInAs = sessionStorage.getItem('assetlog-logged-in') || ''; }catch(e){}
  if(loggedInAs){
    showApp(loggedInAs);
  } else {
    document.getElementById('login-gate').classList.remove('hidden');
    document.getElementById('app-root').classList.remove('visible');
    document.getElementById('login-username').focus();
  }
}
function showApp(username){
  document.getElementById('login-gate').classList.add('hidden');
  document.getElementById('app-root').classList.add('visible');
  document.getElementById('session-user').textContent = username;
  init();
}
document.getElementById('login-form').addEventListener('submit', (e)=>{
  e.preventDefault();
  const user = document.getElementById('login-username').value.trim();
  const pass = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  if(user === IT_LOGIN.username && pass === IT_LOGIN.password){
    try{ sessionStorage.setItem('assetlog-logged-in', user); }catch(e){}
    errEl.textContent = '';
    showApp(user);
  } else {
    errEl.textContent = 'Incorrect username or password.';
  }
});
document.getElementById('logout-btn').addEventListener('click', ()=>{
  try{ sessionStorage.removeItem('assetlog-logged-in'); }catch(e){}
  document.getElementById('login-password').value = '';
  document.getElementById('app-root').classList.remove('visible');
  document.getElementById('login-gate').classList.remove('hidden');
});

/*HELPERS */
function todayStr(){ return new Date().toISOString().slice(0,10); }
function fmtDate(s){
  if(!s) return '—';
  const str = String(s).slice(0,10);
  const parts = str.split('-');
  if(parts.length<3) return str;
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${parseInt(parts[2],10)} ${months[parseInt(parts[1],10)-1]} ${parts[0]}`;
}
function escapeHtml(str){
  const d = document.createElement('div');
  d.textContent = str==null ? '' : String(str);
  return d.innerHTML;
}
function showToast(msg, isErr){
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (isErr ? ' err' : '');
  setTimeout(()=>t.classList.remove('show'), 2600);
}
function setConn(state, label){
  const dot = document.getElementById('conn-dot');
  dot.className = 'conn-dot' + (state==='ok' ? ' ok' : state==='err' ? ' err' : state==='demo' ? ' demo' : '');
  document.getElementById('conn-text').textContent = label;
  connected = state==='ok' || state==='demo';
}

/* API LAYER (Google Sheets via Apps Script, or demo mock) */
async function apiGet(action, params){
  if(DEMO_MODE) return mockApiGet(action, params);
  if(!SCRIPT_URL) throw new Error('NO_URL');
  const qs = new URLSearchParams({action, ...(params||{})});
  const res = await fetch(SCRIPT_URL + '?' + qs.toString());
  if(!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}
async function apiPost(action, data){
  if(DEMO_MODE) return mockApiPost(action, data);
  if(!SCRIPT_URL) throw new Error('NO_URL');
  const res = await fetch(SCRIPT_URL, {
    method:'POST',
    headers:{'Content-Type':'text/plain;charset=utf-8'},
    body: JSON.stringify({ action, data })
  });
  if(!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function loadDB(){
  if(DEMO_MODE){
    try{
      setConn('demo','Loading demo data…');
      const data = await apiGet('getData');
      DB.devices = (data.devices||[]).map(normalizeDevice);
      DB.employees = data.employees||[];
      DB.maintenance = data.maintenance||[];
      setConn('demo','Demo data (local only, no real sheet)');
    }catch(err){
      console.error(err);
      setConn('err','Demo data failed to load');
    }
    return;
  }
  if(!SCRIPT_URL){ setConn('none','Not connected — see Data source'); return; }
  try{
    setConn('none','Loading…');
    const data = await apiGet('getData');
    DB.devices = (data.devices||[]).map(normalizeDevice);
    DB.employees = data.employees||[];
    DB.maintenance = data.maintenance||[];
    setConn('ok', 'Connected — live Google Sheet');
  }catch(err){
    console.error(err);
    setConn('err','Connection failed');
    showToast('Could not reach the Google Sheet. Check the URL under Data source.', true);
  }
}
function normalizeDevice(d){
  return {
    serial: d.serial||'', assetId: d.assetId||'', company: d.company||'',
    model: d.model||'', type: d.type||'', specs: d.specs||'',
    employeeId: d.employeeId||'', deliveryDate: d.deliveryDate||'',
    status: d.status||'available'
  };
}

/* ============ DERIVED DATA ============ */
function empName(id){ const e = DB.employees.find(e=>e.employeeId===id); return e ? e.name : ''; }
function empDept(id){ const e = DB.employees.find(e=>e.employeeId===id); return e ? e.department : ''; }
function statusLabel(s){ return { in_use:'In use', available:'Available', maintenance:'In maintenance', retired:'Retired' }[s] || s; }
function deviceMaint(serial){ return DB.maintenance.filter(m=>m.serial===serial).sort((a,b)=> String(b.date).localeCompare(String(a.date))); }
function lastServiceDate(serial){ const r = deviceMaint(serial); return r.length ? r[0].date : null; }

/* ============ NAV ============ */
const pageMeta = {
  search:{title:'Lookup a device', sub:'Search by serial number to see full device and service history.'},
  dashboard:{title:'Dashboard', sub:'Fleet status at a glance.'},
  devices:{title:'Devices', sub:'Every registered device in one place.'},
  employees:{title:'Employees', sub:'Staff and the devices assigned to them.'},
  portal:{title:'Notify employee', sub:'Send a status update straight to an employee\u2019s email.'},
  settings:{title:'Data source', sub:'Connect this app to your Google Sheet, or try it with demo data.'}
};
document.querySelectorAll('#sidenav button').forEach(btn=>{
  btn.addEventListener('click', ()=> switchView(btn.dataset.view));
});
function switchView(name){
  document.querySelectorAll('#sidenav button').forEach(b=>b.classList.toggle('active', b.dataset.view===name));
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('active'));
  document.getElementById('view-'+name).classList.add('active');
  document.getElementById('page-title').textContent = pageMeta[name].title;
  document.getElementById('page-sub').textContent = pageMeta[name].sub;
  if(name==='devices') renderDevicesTable();
  if(name==='employees') renderEmployeesTable();
  if(name==='dashboard') renderDashboard();
  if(name==='portal') renderPortalForm();
  if(name==='settings') renderSettings();
}

document.getElementById('refresh-btn').addEventListener('click', async ()=>{
  document.getElementById('refresh-spinner').style.display='inline-block';
  await loadDB();
  renderDevicesTable(); renderEmployeesTable(); renderDashboard();
  document.getElementById('refresh-spinner').style.display='none';
  showToast(DEMO_MODE ? 'Demo data refreshed' : 'Data refreshed from Google Sheet');
});

/* ============ SETTINGS VIEW ============ */
function renderSettings(){
  document.getElementById('script-url-input').value = SCRIPT_URL;
  const statusEl = document.getElementById('settings-status');
  const demoStatusEl = document.getElementById('demo-status');

  if(DEMO_MODE){
    demoStatusEl.innerHTML = `<span style="color:var(--teal-deep);">✓ Demo mode is on — all data below is fake and stored only in this browser.</span>`;
  } else {
    demoStatusEl.innerHTML = `<span style="color:var(--text-faint);">Demo mode is off.</span>`;
  }

  statusEl.innerHTML = SCRIPT_URL
    ? (connected && !DEMO_MODE ? `<span style="color:var(--teal-deep);">✓ Connected to your Google Sheet.</span>` : `<span style="color:var(--coral);">URL saved, but not currently active${DEMO_MODE ? ' (demo mode is on)' : ' — last connection attempt failed'}.</span>`)
    : `<span style="color:var(--text-faint);">No sheet connected yet — data won't be saved anywhere until you add a URL.</span>`;
}
document.getElementById('save-url-btn').addEventListener('click', async ()=>{
  const url = document.getElementById('script-url-input').value.trim();
  if(!url){ showToast('Paste your Apps Script web app URL first', true); return; }
  SCRIPT_URL = url;
  DEMO_MODE = false;
  try{
    localStorage.setItem('assetlog-script-url', url);
    localStorage.setItem('assetlog-demo-mode', 'false');
  }catch(e){}
  await loadDB();
  renderSettings();
  renderDevicesTable(); renderEmployeesTable();
  if(connected) showToast('Connected — pulling live data from your sheet');
});
document.getElementById('enable-demo-btn').addEventListener('click', async ()=>{
  DEMO_MODE = true;
  try{ localStorage.setItem('assetlog-demo-mode', 'true'); }catch(e){}
  await loadDB();
  renderSettings();
  renderDevicesTable(); renderEmployeesTable(); renderDashboard();
  showToast('Demo data loaded — explore freely, nothing here is real');
});
document.getElementById('disable-demo-btn').addEventListener('click', async ()=>{
  DEMO_MODE = false;
  try{ localStorage.setItem('assetlog-demo-mode', 'false'); }catch(e){}
  await loadDB();
  renderSettings();
  renderDevicesTable(); renderEmployeesTable(); renderDashboard();
  showToast('Demo mode off');
});
document.getElementById('reset-demo-btn').addEventListener('click', async ()=>{
  resetDemoDB();
  if(DEMO_MODE){
    await loadDB();
    renderDevicesTable(); renderEmployeesTable(); renderDashboard();
  }
  showToast('Demo data reset to its original sample values');
});

/* ============ SEARCH ============ */
document.getElementById('search-btn').addEventListener('click', doSearch);
document.getElementById('search-input').addEventListener('keydown', e=>{ if(e.key==='Enter') doSearch(); });
document.querySelector('[data-demo]').addEventListener('click', ()=>{
  document.getElementById('search-input').value = document.querySelector('[data-demo]').textContent;
  doSearch();
});
function doSearch(){
  const q = document.getElementById('search-input').value.trim();
  const resultEl = document.getElementById('search-result');
  if(!q){ resultEl.innerHTML=''; return; }
  if(!SCRIPT_URL && !DEMO_MODE){ resultEl.innerHTML = notConnectedNotice(); return; }
  const device = DB.devices.find(d=> d.serial.toLowerCase() === q.toLowerCase());
  if(!device){
    resultEl.innerHTML = `<div class="empty">No device found for serial <span class="mono">${escapeHtml(q)}</span>. Check the number or register it under <b>Devices</b>.</div>`;
    return;
  }
  renderDeviceCard(device, resultEl);
}
function notConnectedNotice(){
  return `<div class="empty">Not connected to a Google Sheet yet. Go to <b>Data source</b> in the sidebar to connect one, or turn on demo data to try the app now.</div>`;
}

function renderDeviceCard(device, container){
  const recs = deviceMaint(device.serial);
  const emp = device.employeeId ? empName(device.employeeId) : null;
  const dept = device.employeeId ? empDept(device.employeeId) : null;
  const historyRows = recs.map(r=>`
    <tr><td class="mono">${fmtDate(r.date)}</td><td>${escapeHtml(r.problem)}</td><td>${escapeHtml(r.action)}</td><td>${escapeHtml(r.technician)}</td><td>${escapeHtml(r.status)}</td></tr>`).join('');
  const repeatNote = recs.length >= 3 ? `<div class="repeat-flag">⚠ ${recs.length} service events on record — check for a recurring issue.</div>` : '';

  container.innerHTML = `
    <div class="tag-card">
      <div class="tag-strip"></div>
      <div class="tag-body">
        <div class="tag-top">
          <div>
            <div class="tag-serial-label">Serial number</div>
            <div class="tag-serial">${escapeHtml(device.serial)}</div>
            <div class="tag-device">${escapeHtml(device.company)} ${escapeHtml(device.model)} · ${escapeHtml(device.type)}</div>
          </div>
          <span class="status-pill status-${device.status}">${statusLabel(device.status)}</span>
        </div>
        <div class="tag-grid">
          <div class="tag-field"><label>Asset ID</label><div class="mono">${device.assetId || '—'}</div></div>
          <div class="tag-field"><label>Specs</label><div>${device.specs || '—'}</div></div>
          <div class="tag-field"><label>Current employee</label><div>${emp ? escapeHtml(emp) : '— unassigned —'}</div></div>
          <div class="tag-field"><label>Department</label><div>${dept ? escapeHtml(dept) : '—'}</div></div>
          <div class="tag-field"><label>Delivered</label><div>${fmtDate(device.deliveryDate)}</div></div>
          <div class="tag-field"><label>Last service</label><div>${recs.length ? fmtDate(recs[0].date) : 'No history'}</div></div>
        </div>
        <div class="tag-actions">
          <button class="btn primary small" id="log-maint-btn">+ Log maintenance</button>
          <button class="btn small" id="reassign-btn">Reassign employee</button>
        </div>
        ${repeatNote}
        <div class="hist-title">Maintenance history (${recs.length})</div>
        ${recs.length ? `<table><thead><tr><th>Date</th><th>Problem</th><th>Action taken</th><th>Technician</th><th>Status</th></tr></thead><tbody>${historyRows}</tbody></table>` : `<div class="empty">No maintenance recorded yet for this device.</div>`}
      </div>
    </div>`;
  document.getElementById('log-maint-btn').addEventListener('click', ()=> openMaintModal(device.serial));
  document.getElementById('reassign-btn').addEventListener('click', ()=> openReassignModal(device));
}

/* ============ MAINTENANCE MODAL ============ */
function openMaintModal(serial){
  const bg = document.getElementById('maint-modal-bg');
  document.getElementById('maint-form-fields').innerHTML = `
    <div class="field mono-input"><label>Serial number</label><input type="text" value="${escapeHtml(serial)}" disabled></div>
    <div class="field"><label>Date</label><input type="date" id="mf-date" value="${todayStr()}"></div>
    <div class="field" style="grid-column:1/-1;"><label>Problem</label><input type="text" id="mf-problem" placeholder="e.g. Wi-Fi not working"></div>
    <div class="field" style="grid-column:1/-1;"><label>Action taken</label><input type="text" id="mf-action" placeholder="e.g. Network driver updated"></div>
    <div class="field"><label>Technician</label><input type="text" id="mf-tech" placeholder="Technician name"></div>
    <div class="field"><label>Status</label><select id="mf-status"><option value="Completed">Completed</option><option value="In progress">In progress</option><option value="Awaiting parts">Awaiting parts</option></select></div>`;
  bg.classList.add('show');
  document.getElementById('maint-save').onclick = async ()=>{
    const problem = document.getElementById('mf-problem').value.trim();
    const action = document.getElementById('mf-action').value.trim();
    const tech = document.getElementById('mf-tech').value.trim();
    if(!problem || !tech){ showToast('Problem and technician are required', true); return; }
    const rec = { id:'m'+Date.now(), serial, date: document.getElementById('mf-date').value || todayStr(), problem, action, technician: tech, status: document.getElementById('mf-status').value };
    try{
      await apiPost('addMaintenance', rec);
      DB.maintenance.push(rec);
      const device = DB.devices.find(d=>d.serial===serial);
      if(device && rec.status !== 'Completed' && device.status !== 'maintenance'){
        device.status = 'maintenance';
        await apiPost('updateDevice', {serial, status:'maintenance'});
      }
      bg.classList.remove('show');
      showToast('Maintenance record saved' + (DEMO_MODE ? ' (demo)' : ' to the sheet'));
      renderDeviceCard(DB.devices.find(d=>d.serial===serial), document.getElementById('search-result'));
      renderDevicesTable();
    }catch(err){ showToast('Could not save — check your connection', true); }
  };
}
document.getElementById('maint-cancel').addEventListener('click', ()=> document.getElementById('maint-modal-bg').classList.remove('show'));

/* ============ REASSIGN MODAL ============ */
function openReassignModal(device){
  const bg = document.getElementById('reassign-modal-bg');
  const empOptions = DB.employees.map(e=>`<option value="${e.employeeId}" ${e.employeeId===device.employeeId?'selected':''}>${escapeHtml(e.name)} (${e.employeeId})</option>`).join('');
  document.getElementById('reassign-form-fields').innerHTML = `
    <div class="field" style="grid-column:1/-1;"><label>Assign to employee</label>
      <select id="rf-emp"><option value="">— Unassigned —</option>${empOptions}</select>
    </div>`;
  bg.classList.add('show');
  document.getElementById('reassign-save').onclick = async ()=>{
    const empId = document.getElementById('rf-emp').value;
    const status = empId ? 'in_use' : 'available';
    try{
      await apiPost('updateDevice', {serial: device.serial, employeeId: empId, status});
      device.employeeId = empId; device.status = status;
      bg.classList.remove('show');
      showToast('Assignment updated' + (DEMO_MODE ? ' (demo)' : ' in the sheet'));
      renderDeviceCard(device, document.getElementById('search-result'));
      renderDevicesTable();
    }catch(err){ showToast('Could not save — check your connection', true); }
  };
}
document.getElementById('reassign-cancel').addEventListener('click', ()=> document.getElementById('reassign-modal-bg').classList.remove('show'));

/* ============ DEVICES ============ */
function renderDevicesTable(){
  const tbody = document.getElementById('devices-tbody');
  if(!SCRIPT_URL && !DEMO_MODE){ tbody.innerHTML = `<tr><td colspan="5">${notConnectedNotice()}</td></tr>`; return; }
  if(!DB.devices.length){ tbody.innerHTML = `<tr><td colspan="5"><div class="empty">No devices registered yet.</div></td></tr>`; return; }
  tbody.innerHTML = DB.devices.map(d=>{
    const last = lastServiceDate(d.serial);
    return `<tr data-serial="${escapeHtml(d.serial)}">
      <td class="link-serial mono">${escapeHtml(d.serial)}</td>
      <td>${escapeHtml(d.type)} — ${escapeHtml(d.company)} ${escapeHtml(d.model)}</td>
      <td>${d.employeeId ? escapeHtml(empName(d.employeeId)) : '—'}</td>
      <td><span class="status-pill status-${d.status}">${statusLabel(d.status)}</span></td>
      <td>${last ? fmtDate(last) : '—'}</td>
    </tr>`;
  }).join('');
  tbody.querySelectorAll('tr[data-serial]').forEach(tr=>{
    tr.addEventListener('click', ()=>{
      document.getElementById('search-input').value = tr.dataset.serial;
      switchView('search'); doSearch();
    });
  });
}
document.getElementById('add-device-btn').addEventListener('click', ()=>{
  if(!SCRIPT_URL && !DEMO_MODE){ showToast('Connect a Google Sheet or turn on demo data first (Data source)', true); return; }
  const panel = document.getElementById('device-form-panel');
  const empOptions = DB.employees.map(e=>`<option value="${e.employeeId}">${escapeHtml(e.name)} (${e.employeeId})</option>`).join('');
  panel.innerHTML = `
    <h3>Register a device</h3>
    <div class="form-grid">
      <div class="field mono-input"><label>Serial number *</label><input type="text" id="df-serial" placeholder="SN-2026-0001"></div>
      <div class="field mono-input"><label>Asset ID</label><input type="text" id="df-asset"></div>
      <div class="field"><label>Company</label><input type="text" id="df-company" placeholder="Dell, HP, Lenovo…"></div>
      <div class="field"><label>Model</label><input type="text" id="df-model"></div>
      <div class="field"><label>Type</label><input type="text" id="df-type" placeholder="Laptop, Desktop, Monitor…"></div>
      <div class="field"><label>Specs</label><input type="text" id="df-specs" placeholder="i7, 16GB RAM, 512GB SSD"></div>
      <div class="field"><label>Assign to employee</label><select id="df-emp"><option value="">— Unassigned —</option>${empOptions}</select></div>
      <div class="field"><label>Delivery date</label><input type="date" id="df-date" value="${todayStr()}"></div>
      <div class="field"><label>Status</label><select id="df-status"><option value="in_use">In use</option><option value="available">Available</option><option value="maintenance">In maintenance</option><option value="retired">Retired</option></select></div>
    </div>
    <div class="form-actions"><button class="btn primary" id="df-save">Save device</button><button class="btn" id="df-cancel">Cancel</button></div>`;
  panel.style.display = 'block';
  document.getElementById('df-cancel').addEventListener('click', ()=> panel.style.display='none');
  document.getElementById('df-save').addEventListener('click', async ()=>{
    const serial = document.getElementById('df-serial').value.trim();
    if(!serial){ showToast('Serial number is required', true); return; }
    if(DB.devices.find(d=>d.serial===serial)){ showToast('That serial number already exists', true); return; }
    const device = normalizeDevice({
      serial, assetId: document.getElementById('df-asset').value.trim(),
      company: document.getElementById('df-company').value.trim(),
      model: document.getElementById('df-model').value.trim(),
      type: document.getElementById('df-type').value.trim(),
      specs: document.getElementById('df-specs').value.trim(),
      employeeId: document.getElementById('df-emp').value,
      deliveryDate: document.getElementById('df-date').value || todayStr(),
      status: document.getElementById('df-status').value
    });
    try{
      await apiPost('addDevice', device);
      DB.devices.push(device);
      panel.style.display = 'none';
      renderDevicesTable();
      showToast('Device saved' + (DEMO_MODE ? ' (demo)' : ' to the sheet'));
    }catch(err){ showToast('Could not save — check your connection', true); }
  });
});

/* ============ EMPLOYEES ============ */
function renderEmployeesTable(){
  const tbody = document.getElementById('employees-tbody');
  if(!SCRIPT_URL && !DEMO_MODE){ tbody.innerHTML = `<tr><td colspan="5">${notConnectedNotice()}</td></tr>`; return; }
  if(!DB.employees.length){ tbody.innerHTML = `<tr><td colspan="5"><div class="empty">No employees registered yet.</div></td></tr>`; return; }
  tbody.innerHTML = DB.employees.map(e=>{
    const devs = DB.devices.filter(d=>d.employeeId===e.employeeId);
    return `<tr><td class="mono">${escapeHtml(e.employeeId)}</td><td>${escapeHtml(e.name)}</td><td>${escapeHtml(e.department)}</td><td>${escapeHtml(e.contact)}</td>
      <td>${devs.length ? devs.map(d=>`<span class="mono">${escapeHtml(d.serial)}</span>`).join(', ') : '—'}</td></tr>`;
  }).join('');
}
document.getElementById('add-employee-btn').addEventListener('click', ()=>{
  if(!SCRIPT_URL && !DEMO_MODE){ showToast('Connect a Google Sheet or turn on demo data first (Data source)', true); return; }
  const panel = document.getElementById('employee-form-panel');
  panel.innerHTML = `
    <h3>Add an employee</h3>
    <div class="form-grid">
      <div class="field mono-input"><label>Employee ID *</label><input type="text" id="ef-id" placeholder="EMP-104"></div>
      <div class="field"><label>Name *</label><input type="text" id="ef-name"></div>
      <div class="field"><label>Department</label><input type="text" id="ef-dept"></div>
      <div class="field"><label>Contact</label><input type="text" id="ef-contact" placeholder="email or extension"></div>
    </div>
    <div class="form-actions"><button class="btn primary" id="ef-save">Save employee</button><button class="btn" id="ef-cancel">Cancel</button></div>`;
  panel.style.display = 'block';
  document.getElementById('ef-cancel').addEventListener('click', ()=> panel.style.display='none');
  document.getElementById('ef-save').addEventListener('click', async ()=>{
    const id = document.getElementById('ef-id').value.trim();
    const name = document.getElementById('ef-name').value.trim();
    if(!id || !name){ showToast('Employee ID and name are required', true); return; }
    if(DB.employees.find(e=>e.employeeId===id)){ showToast('That employee ID already exists', true); return; }
    const employee = { employeeId:id, name, department: document.getElementById('ef-dept').value.trim(), contact: document.getElementById('ef-contact').value.trim() };
    try{
      await apiPost('addEmployee', employee);
      DB.employees.push(employee);
      panel.style.display = 'none';
      renderEmployeesTable();
      showToast('Employee saved' + (DEMO_MODE ? ' (demo)' : ' to the sheet'));
    }catch(err){ showToast('Could not save — check your connection', true); }
  });
});

/* ============ NOTIFY EMPLOYEE ============ */
function renderPortalForm(){
  document.getElementById('nf-emp').value = '';
  document.getElementById('nf-serial').value = '';
  document.getElementById('nf-template').value = '';
  document.getElementById('nf-message').value = '';
  document.getElementById('nf-emp-preview').textContent = '';
  document.getElementById('nf-emp-preview').style.color = '';
  updateEmployeePreview();
}
function updateEmployeePreview(){
  const empId = document.getElementById('nf-emp').value.trim();
  const preview = document.getElementById('nf-emp-preview');
  if(!empId){ preview.textContent = ''; return; }
  const emp = DB.employees.find(e=>e.employeeId===empId);
  if(emp){
    preview.textContent = `${emp.name} — ${emp.contact || 'no email on file'}`;
    preview.style.color = emp.contact ? 'var(--teal-deep)' : 'var(--coral)';
  } else {
    preview.textContent = 'No employee found with this ID';
    preview.style.color = 'var(--coral)';
  }
}
document.getElementById('nf-emp').addEventListener('input', updateEmployeePreview);
document.getElementById('nf-template').addEventListener('change', (e)=>{
  if(e.target.value){ document.getElementById('nf-message').value = e.target.value; }
});
document.getElementById('portal-submit').addEventListener('click', async ()=>{
  if(!SCRIPT_URL && !DEMO_MODE){ showToast('Connect a Google Sheet or turn on demo data first (Data source)', true); return; }
  const empId = document.getElementById('nf-emp').value.trim();
  const serial = document.getElementById('nf-serial').value.trim();
  const message = document.getElementById('nf-message').value.trim();
  if(!empId || !message){ showToast('Employee ID and a message are required', true); return; }
  const emp = DB.employees.find(e=>e.employeeId===empId);
  if(!emp){ showToast('No employee found with that ID', true); return; }
  if(!emp.contact){ showToast('This employee has no email on file', true); return; }
  try{
    const res = await apiPost('notifyEmployee', { employeeId: empId, serial, message });
    if(res && res.ok === false){
      showToast('Could not send the email — check the Apps Script logs', true);
      return;
    }
    showToast(DEMO_MODE
      ? `Simulated: email would be sent to ${emp.name} (${emp.contact})`
      : `Email sent to ${emp.name} (${emp.contact})`);
    renderPortalForm();
  }catch(err){ showToast('Could not send — check your connection', true); }
});

/* ============ DASHBOARD ============ */
function renderDashboard(){
  if(!SCRIPT_URL && !DEMO_MODE){
    document.getElementById('stats-grid').innerHTML = notConnectedNotice();
    document.getElementById('recent-maint').innerHTML = '';
    document.getElementById('frequent-devices').innerHTML = '';
    return;
  }
  const total = DB.devices.length;
  const inUse = DB.devices.filter(d=>d.status==='in_use').length;
  const available = DB.devices.filter(d=>d.status==='available').length;
  const maint = DB.devices.filter(d=>d.status==='maintenance').length;
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card"><div class="num">${total}</div><div class="lbl">Total devices</div></div>
    <div class="stat-card c-ink"><div class="num">${inUse}</div><div class="lbl">In use</div></div>
    <div class="stat-card c-amber"><div class="num">${available}</div><div class="lbl">Available</div></div>
    <div class="stat-card c-coral"><div class="num">${maint}</div><div class="lbl">In maintenance</div></div>
    <div class="stat-card"><div class="num">${DB.maintenance.length}</div><div class="lbl">Service records logged</div></div>`;
  const recent = [...DB.maintenance].sort((a,b)=> String(b.date).localeCompare(String(a.date))).slice(0,6);
  document.getElementById('recent-maint').innerHTML = recent.length ? recent.map(r=>`
    <div class="side-row"><span>${escapeHtml(r.problem)} <span class="sd mono">· ${escapeHtml(r.serial)}</span></span><span class="sd mono">${fmtDate(r.date)}</span></div>`).join('') : `<div class="empty">No service records yet.</div>`;
  const counts = {};
  DB.maintenance.forEach(m=> counts[m.serial] = (counts[m.serial]||0)+1);
  const frequent = Object.entries(counts).filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1]).slice(0,6);
  document.getElementById('frequent-devices').innerHTML = frequent.length ? frequent.map(([serial,c])=>`
    <div class="side-row"><span class="mono">${escapeHtml(serial)}</span><span class="sd">${c} service events</span></div>`).join('') : `<div class="empty">No repeat service patterns yet.</div>`;
}

/* ============ INIT ============ */
let initialized = false;
async function init(){
  if(initialized) return;
  initialized = true;
  await loadDB();
  renderDevicesTable();
  renderEmployeesTable();
  renderSettings();
}

checkLoginState();
