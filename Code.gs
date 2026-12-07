/**
 * ModeloCheck: ¿Qué modelo usarías?
 * Google Apps Script para persistencia real en Google Sheets.
 *
 * INSTRUCCIONES DE DESPLIEGUE:
 * 1. Abre tu hoja de cálculo en Google Sheets y ve a Extensiones > Apps Script.
 * 2. Pega todo este código en el archivo Code.gs y guarda el proyecto.
 * 3. Haz clic en Implementar > Nueva implementación.
 * 4. Selecciona tipo "Aplicación web".
 * 5. En "Ejecutar como": Yo (tu cuenta).
 * 6. En "Quién tiene acceso": Cualquier usuario.
 * 7. Copia la URL terminada en /exec y pégala en la constante GOOGLE_SCRIPT_URL en src/App.tsx.
 */

var SHEET_NAME = 'Respuestas';
var HEADERS = [
  'Timestamp',
  'ID_Sesion',
  'Nombre',
  'Programa',
  'Escenario',
  'Modelo_Elegido',
  'Variables_Propuestas',
  'Metrica_Elegida',
  'Justificacion',
  'Autoevaluacion_1a5',
  'Retroalimentacion_IA',
  'Duracion_Seg',
  'Dispositivo'
];

function getOrCreateSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }

  return sheet;
}

function doGet(e) {
  try {
    var sheet = getOrCreateSheet_();
    var totalRegistros = Math.max(0, sheet.getLastRow() - 1);

    return ContentService
      .createTextOutput(
        JSON.stringify({
          status: 'ok',
          service: 'ModeloCheck Google Apps Script',
          sheet: SHEET_NAME,
          totalRegistros: totalRegistros
        })
      )
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(
        JSON.stringify({
          status: 'error',
          message: err && err.message ? err.message : String(err)
        })
      )
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw new Error('Cuerpo de la solicitud vacío.');
    }

    var payload = JSON.parse(e.postData.contents);
    var sheet = getOrCreateSheet_();

    var row = [
      new Date(),
      payload.ID_Sesion || '',
      payload.Nombre || '',
      payload.Programa || '',
      payload.Escenario || '',
      payload.Modelo_Elegido || '',
      payload.Variables_Propuestas || '',
      payload.Metrica_Elegida || '',
      payload.Justificacion || '',
      payload.Autoevaluacion_1a5 !== undefined ? payload.Autoevaluacion_1a5 : '',
      payload.Retroalimentacion_IA || '',
      payload.Duracion_Seg !== undefined ? payload.Duracion_Seg : '',
      payload.Dispositivo || ''
    ];

    sheet.appendRow(row);

    return ContentService
      .createTextOutput(
        JSON.stringify({
          status: 'ok',
          message: 'Registro guardado en la pestaña ' + SHEET_NAME,
          ID_Sesion: payload.ID_Sesion || ''
        })
      )
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(
        JSON.stringify({
          status: 'error',
          message: err && err.message ? err.message : String(err)
        })
      )
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
