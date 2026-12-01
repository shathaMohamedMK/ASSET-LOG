const SHEET_DEVICES = 'Devices';
const SHEET_EMPLOYEES = 'Employees';
const SHEET_MAINTENANCE = 'Maintenance';
const SHEET_NOTIFICATIONS = 'Notifications';

function doGet(e){
  const action = e.parameter.action;
  let result = {};
  if(action === 'getData'){
    result = {
      devices: sheetToObjects(SHEET_DEVICES),
      employees: sheetToObjects(SHEET_EMPLOYEES),
      maintenance: sheetToObjects(SHEET_MAINTENANCE)
    };
  }
  return jsonOutput(result);
}

function doPost(e){
  const body = JSON.parse(e.postData.contents);
  const action = body.action;
  const data = body.data;
  let result = { ok: false };

  if(action === 'addDevice'){
    appendRow(SHEET_DEVICES, data);
    result = { ok: true };
  } else if(action === 'addEmployee'){
    appendRow(SHEET_EMPLOYEES, data);
    result = { ok: true };
  } else if(action === 'addMaintenance'){
    appendRow(SHEET_MAINTENANCE, data);
    result = { ok: true };
  } else if(action === 'updateDevice'){
    updateRow(SHEET_DEVICES, 'serial', data.serial, data);
    result = { ok: true };
  } else if(action === 'notifyEmployee'){
    result = notifyEmployee(data);
  }

  return jsonOutput(result);
}

/* ---- send the actual email, and log it ---- */
function notifyEmployee(data){
  const employees = sheetToObjects(SHEET_EMPLOYEES);
  const employee = employees.find(function(emp){ return emp.employeeId === data.employeeId; });

  const logRow = {
    id: 'n' + new Date().getTime(),
    employeeId: data.employeeId,
    serial: data.serial || '',
    message: data.message || '',
    sentAt: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd'),
    emailStatus: 'Failed'
  };

  if(!employee || !employee.contact){
    logRow.emailStatus = 'No email on file';
    appendRow(SHEET_NOTIFICATIONS, logRow);
    return { ok: false, error: 'EMPLOYEE_OR_EMAIL_NOT_FOUND' };
  }

  try{
    const subject = data.serial
      ? 'IT update on your device (' + data.serial + ')'
      : 'IT update';
    MailApp.sendEmail(employee.contact, subject, data.message || '');
    logRow.emailStatus = 'Sent';
    appendRow(SHEET_NOTIFICATIONS, logRow);
    return { ok: true };
  }catch(err){
    logRow.emailStatus = 'Failed: ' + err.message;
    appendRow(SHEET_NOTIFICATIONS, logRow);
    return { ok: false, error: err.message };
  }
}

/* ---- sheet <-> object helpers ---- */
function getSheet(name){
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if(!sheet){
    sheet = ss.insertSheet(name);
  }
  return sheet;
}

function sheetToObjects(sheetName){
  const sheet = getSheet(sheetName);
  const values = sheet.getDataRange().getValues();
  if(values.length < 2) return [];
  const headers = values[0];
  const rows = values.slice(1);
  return rows
    .filter(function(row){ return row.some(function(cell){ return cell !== '' && cell !== null; }); })
    .map(function(row){
      const obj = {};
      headers.forEach(function(h, i){
        let v = row[i];
        if(v instanceof Date){
          v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        }
        obj[h] = v === null || v === undefined ? '' : v;
      });
      return obj;
    });
}

function appendRow(sheetName, dataObj){
  const sheet = getSheet(sheetName);
  const headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
  const row = headers.map(function(h){ return dataObj[h] !== undefined ? dataObj[h] : ''; });
  sheet.appendRow(row);
}

function updateRow(sheetName, keyField, keyValue, updates){
  const sheet = getSheet(sheetName);
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const keyCol = headers.indexOf(keyField);
  if(keyCol === -1) return false;
  for(let r = 1; r < values.length; r++){
    if(values[r][keyCol] === keyValue){
      headers.forEach(function(h, c){
        if(updates[h] !== undefined){
          sheet.getRange(r + 1, c + 1).setValue(updates[h]);
        }
      });
      return true;
    }
  }
  return false;
}

function jsonOutput(obj){
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
