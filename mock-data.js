/* ============================================================
   ASSET//LOG — Demo / Fake Database
   ------------------------------------------------------------
   Lets you click through the whole app with no real backend.
   Data lives in the browser's localStorage, seeded from
   DEMO_SEED below on first load. Refreshing the page keeps
   your edits; "Reset demo data" in Settings puts it back to
   the seed values.

  
   ============================================================ */

/* ---- IT login (demo only — see note in the login screen) ---- */
const IT_LOGIN = {
  username: 'admin',
  password: 'itadmin123'
};
/* This is a client-side check, meant only to keep the prototype
   from being wide open while you're testing it. It is NOT real
   security — anyone who can view this file's source can read
   the password.  */

const DEMO_SEED = {
  devices: [
    { serial:'SN-2024-0031', assetId:'AST-0117', company:'Dell', model:'Latitude 5440', type:'Laptop', specs:'i7-1355U, 16GB RAM, 512GB SSD', employeeId:'EMP-101', deliveryDate:'2024-02-12', status:'in_use' },
    { serial:'SN-2024-0088', assetId:'AST-0164', company:'Apple', model:'MacBook Pro 14"', type:'Laptop', specs:'M3 Pro, 18GB RAM, 512GB SSD', employeeId:'EMP-102', deliveryDate:'2024-05-03', status:'in_use' },
    { serial:'SN-2025-0012', assetId:'AST-0201', company:'HP', model:'EliteDesk 800 G9', type:'Desktop', specs:'i5-13500, 16GB RAM, 256GB SSD', employeeId:'EMP-103', deliveryDate:'2025-01-20', status:'in_use' },
    { serial:'SN-2025-0045', assetId:'AST-0233', company:'Lenovo', model:'ThinkPad T14', type:'Laptop', specs:'Ryzen 7 PRO, 16GB RAM, 1TB SSD', employeeId:'', deliveryDate:'2025-03-11', status:'available' },
    { serial:'SN-2023-0207', assetId:'AST-0058', company:'Dell', model:'UltraSharp U2723QE', type:'Monitor', specs:'27" 4K', employeeId:'EMP-101', deliveryDate:'2023-09-01', status:'in_use' },
    { serial:'SN-2022-0140', assetId:'AST-0029', company:'HP', model:'ProBook 450 G8', type:'Laptop', specs:'i5-1135G7, 8GB RAM, 256GB SSD', employeeId:'', deliveryDate:'2022-06-15', status:'maintenance' },
    { serial:'SN-2021-0076', assetId:'AST-0011', company:'Dell', model:'OptiPlex 5090', type:'Desktop', specs:'i5-11500, 8GB RAM, 256GB SSD', employeeId:'', deliveryDate:'2021-04-02', status:'retired' }
  ],
  employees: [
    { employeeId:'EMP-101', name:'Sara Al-Harbi', department:'Finance', contact:'sara.alharbi@company.com' },
    { employeeId:'EMP-102', name:'Omar Nasser', department:'Engineering', contact:'omar.nasser@company.com' },
    { employeeId:'EMP-103', name:'Lina Yousef', department:'Operations', contact:'lina.yousef@company.com' },
    { employeeId:'EMP-104', name:'Khalid Rahman', department:'IT', contact:'khalid.rahman@company.com' }
  ],
  maintenance: [
    { id:'m1', serial:'SN-2024-0031', date:'2024-06-14', problem:'Wi-Fi not working', action:'Replaced network driver', technician:'Khalid Rahman', status:'Completed' },
    { id:'m2', serial:'SN-2024-0031', date:'2024-11-02', problem:'Battery drains fast', action:'Battery health check, recalibrated', technician:'Khalid Rahman', status:'Completed' },
    { id:'m3', serial:'SN-2024-0031', date:'2025-07-19', problem:'Battery drains fast again', action:'Ordered replacement battery', technician:'Khalid Rahman', status:'Awaiting parts' },
    { id:'m4', serial:'SN-2022-0140', date:'2025-12-01', problem:'Won\u2019t power on', action:'Diagnosing motherboard', technician:'Khalid Rahman', status:'In progress' },
    { id:'m5', serial:'SN-2025-0012', date:'2025-04-22', problem:'Blue screen on startup', action:'Reimaged with fresh Windows install', technician:'Khalid Rahman', status:'Completed' },
    { id:'m6', serial:'SN-2023-0207', date:'2024-09-08', problem:'Flickering display', action:'Replaced HDMI cable', technician:'Khalid Rahman', status:'Completed' }
  ],
  notifications: []
};

const DEMO_STORAGE_KEY = 'assetlog-demo-db';

function loadDemoDB(){
  try{
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if(raw) return JSON.parse(raw);
  }catch(e){}
  const seedCopy = JSON.parse(JSON.stringify(DEMO_SEED));
  saveDemoDB(seedCopy);
  return seedCopy;
}
function saveDemoDB(db){
  try{ localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db)); }catch(e){}
}
function resetDemoDB(){
  try{ localStorage.removeItem(DEMO_STORAGE_KEY); }catch(e){}
  return loadDemoDB();
}

function mockDelay(ms){ return new Promise(res=>setTimeout(res, ms==null?280:ms)); }

/* Mirrors the real apiGet/apiPost interface used against the
   Apps Script backend, so app.js doesn't need separate logic. */
async function mockApiGet(action){
  await mockDelay();
  const db = loadDemoDB();
  if(action === 'getData'){
    return { devices: db.devices, employees: db.employees, maintenance: db.maintenance };
  }
  return {};
}

async function mockApiPost(action, data){
  await mockDelay();
  const db = loadDemoDB();
  if(action === 'addDevice'){
    db.devices.push(data);
  } else if(action === 'addEmployee'){
    db.employees.push(data);
  } else if(action === 'addMaintenance'){
    db.maintenance.push(data);
  } else if(action === 'updateDevice'){
    const d = db.devices.find(x=>x.serial===data.serial);
    if(d) Object.assign(d, data);
  } else if(action === 'notifyEmployee'){
    const emp = db.employees.find(e=>e.employeeId===data.employeeId);
    if(!db.notifications) db.notifications = [];
    db.notifications.push({
      id: 'n'+Date.now(),
      employeeId: data.employeeId,
      serial: data.serial || '',
      message: data.message || '',
      sentAt: new Date().toISOString().slice(0,10),
      emailStatus: emp && emp.contact ? 'Simulated (demo mode — no real email sent)' : 'No email on file'
    });
    saveDemoDB(db);
    return { ok: !!(emp && emp.contact) };
  }
  saveDemoDB(db);
  return { ok:true };
}
