const fs = require('node:fs');
const path = require('node:path');

const redstar = 'D:/GPT Codex Redstar/Codex-config/redstar/lib';
const { google } = require(`${redstar}/deps`)('googleapis');
const { getUserAuth } = require(`${redstar}/gsheets`);
const auth = getUserAuth();
if (!auth) throw new Error('В Redstar отсутствует подключение OAuth пользователя.');
const drive = google.drive({ version: 'v3', auth });
const slides = google.slides({ version: 'v1', auth });

const folderId = '1HdOqpeWX6B5pdOxQ7Amb4OzfddFFgUS5';
const fileFields = 'id,name,mimeType,webViewLink,parents,owners(displayName,emailAddress,me),ownedByMe,shared,appProperties';
const permissionFields = 'nextPageToken,permissions(type,role,emailAddress,domain,deleted,allowFileDiscovery,permissionDetails)';
const tag = 'redstar-ingate-geo-2026-12-10';

async function permissions(fileId) {
  const found = [];
  let pageToken;
  do {
    const { data } = await drive.permissions.list({ fileId, fields: permissionFields, supportsAllDrives: true, pageToken });
    found.push(...(data.permissions || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return found;
}

async function listFiles(q) {
  const found = [];
  let pageToken;
  do {
    const { data } = await drive.files.list({ q, fields: `nextPageToken,files(${fileFields})`, pageSize: 100, pageToken });
    found.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return found;
}

async function privateFile(fileId, mimeType, owner) {
  const [{ data: file }, access] = await Promise.all([
    drive.files.get({ fileId, fields: fileFields, supportsAllDrives: true }),
    permissions(fileId),
  ]);
  if (file.mimeType !== mimeType || !file.ownedByMe || access.length !== 1 ||
      access[0].role !== 'owner' || access[0].type !== 'user' || access[0].emailAddress !== owner) {
    throw new Error(`Проверка приватности или формата файла ${fileId} не пройдена.`);
  }
  return { file, access };
}

async function upsert(entry, existing) {
  const request = {
    requestBody: { name: entry.name, mimeType: entry.native, appProperties: { webinar: tag, kind: entry.kind } },
    media: { mimeType: entry.source, body: fs.createReadStream(entry.filename) },
    fields: fileFields,
  };
  if (existing) {
    const { data } = await drive.files.update({ ...request, fileId: existing.id });
    return data;
  }
  const { data } = await drive.files.create(request);
  return data;
}

async function main() {
  const mode = process.argv[2];
  const { data: { user } } = await drive.about.get({ fields: 'user(displayName,emailAddress)' });
  const own = await listFiles(`trashed = false and 'me' in owners and appProperties has { key='webinar' and value='${tag}' }`);
  if (mode === 'probe') {
    const results = await Promise.allSettled([
      drive.files.get({ fileId: folderId, fields: fileFields, supportsAllDrives: true }).then(r => r.data),
      permissions(folderId),
    ]);
    console.log(JSON.stringify({ user, existing: own, folder: results.map(r => r.status === 'fulfilled' ? r.value : safeError(r.reason)) }, null, 2));
    return;
  }
  const verifiedOwner = process.argv[3];
  if (!verifiedOwner || verifiedOwner !== user.emailAddress) throw new Error('Аккаунт владельца отличается от проверенного.');
  const entries = [
    { kind: 'notes', name: 'Ingate GEO, 10.12.2026 · Учебный конспект Redstar', filename: 'work/konspekt.docx', source: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', native: 'application/vnd.google-apps.document' },
    { kind: 'slides', name: 'Ingate GEO, 10.12.2026 · Обучение Redstar', filename: 'work/deck/redstar-training.pptx', source: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', native: 'application/vnd.google-apps.presentation' },
  ];
  const results = [];
  for (const entry of entries) {
    const matches = own.filter(f => f.appProperties?.kind === entry.kind);
    if (matches.length > 1) throw new Error(`Обнаружены дубликаты ${entry.kind}, нужна проверка.`);
    let file = matches[0];
    if (mode === 'upload' && !file) file = await upsert(entry, file);
    if (!file) throw new Error(`Не найден файл ${entry.kind}.`);
    await privateFile(file.id, entry.native, verifiedOwner);
    if (mode === `update-${entry.kind}` && matches.length) {
      file = await upsert(entry, file);
      await privateFile(file.id, entry.native, verifiedOwner);
    }
    results.push({ kind: entry.kind, id: file.id, mimeType: file.mimeType, webViewLink: file.webViewLink, permission: 'owner only' });
  }
  console.log(JSON.stringify(results, null, 2));
  for (const file of results) {
    const { data: pdf } = await drive.files.export({ fileId: file.id, mimeType: 'application/pdf' }, { responseType: 'arraybuffer' });
    fs.writeFileSync(path.join('work', `google-${file.kind}.pdf`), Buffer.from(pdf));
    if (file.kind === 'slides') {
      const shape = 'shape(text(textElements(textRun(content,style(fontFamily,link)))))';
      const notes = 'slideProperties(notesPage(notesProperties,pageElements(objectId,shape(text(textElements(textRun(content)))))))';
      const { data: view } = await slides.presentations.get({
        presentationId: file.id,
        fields: `presentationId,title,pageSize,slides(objectId,pageElements(${shape}),${notes})`,
      });
      fs.writeFileSync(path.join('work', 'google-slides.json'), JSON.stringify(view, null, 2));
    }
  }
}

function safeError(error) {
  const info = error.response?.data;
  const details = info?.error;
  return { code: error.response?.status || error.code, message: details?.message || info?.error_description || error.message, reason: details?.errors?.[0]?.reason || details?.status };
}

main().catch(error => {
  console.error(JSON.stringify(safeError(error)));
  process.exitCode = 1;
});
