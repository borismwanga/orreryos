// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-gray; icon-glyph: download;
// ORRERY OS — installs or updates the Orrery widget script in Scriptable, from the public repository.
// Run it once (and again to update); then add a Scriptable widget and choose the script "Orrery".
const URL = 'https://raw.githubusercontent.com/borismwanga/orreryos/master/platforms/apple/scriptable/Orrery.js';
const code = await new Request(URL).loadString();
if (!code.includes('ORRERY OS')) throw new Error('unexpected download: ' + code.slice(0, 80));
const fm = FileManager.iCloud();
fm.writeString(fm.joinPath(fm.documentsDirectory(), 'Orrery.js'), code);
const a = new Alert();
a.title = 'Orrery installed';
a.message = 'Add a Scriptable widget (home or lock screen), choose the script "Orrery", and optionally a parameter such as: palette=b';
a.addAction('OK');
await a.present();
Script.complete();
