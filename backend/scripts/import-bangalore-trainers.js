const { isPasswordHash } = require('../src/passwords');
const { listUsers, saveUser } = require('../src/mysqlAdminUsersService');

const profilePhoto = 'https://drive.google.com/file/d/1ziyGybAXnZ0cH199YcsST_FAggtXuObj/view?usp=drivesdk';
const trainers = [
  { directoryId: 'U1067', userName: 'Bangalore Digital Marketing Trainer', email: 'dmipcsblr@gmail.com', course: 'Digital Marketing' },
  { directoryId: 'U1068', userName: 'Bangalore Industrial Automation Trainer', email: 'automation.bangaloreipcs@gmail.com', course: 'Industrial Automation' },
  { directoryId: 'U1069', userName: 'Bangalore Information Technology Trainer', email: 'itipcsbangalore@gmail.com', course: 'Information Technology (IT)' },
  { directoryId: 'U1070', userName: 'Bangalore Embedded and IoT Trainer', email: 'ipcsembedded.banglore@gmail.com', course: 'Embedded and IoT' },
  { directoryId: 'U1071', userName: 'Bangalore BMS and CCTV Trainer', email: 'bms.bangaloreipcs@gmail.com', course: 'BMS & CCTV' },
].map(item => ({
  ...item,
  role: 'Trainer',
  department: 'Academic',
  position: 'Trainer',
  level: '5',
  zone: 'South',
  region: 'Karnataka',
  territory: 'Bangalore',
  sittingBranch: 'Bangalore',
  assignedBranches: ['Bangalore'],
  access: 'Trainer',
  status: 'Active',
  mailEligible: 'NO',
  profilePhoto,
}));

async function main() {
  const passwordHash = String(process.env.BANGALORE_TRAINER_PASSWORD_HASH || '').trim();
  if (!isPasswordHash(passwordHash)) throw new Error('Set BANGALORE_TRAINER_PASSWORD_HASH to the scrypt password hash supplied for these trainer accounts. No account was changed.');
  const actor = { email: 'gifty@ipcsglobal.com', name: 'Gifty', role: 'Administrator' };
  const existingAccounts = await listUsers();
  const results = [];
  for (const trainer of trainers) {
    const existing = existingAccounts.find(user => String(user.email || '').trim().toLowerCase() === trainer.email.toLowerCase()
      || String(user.directoryId || '').trim().toLowerCase() === trainer.directoryId.toLowerCase());
    const user = await saveUser(trainer, {
      userId: existing?.userId || null,
      actor,
      passwordHash: existing ? null : passwordHash,
    });
    results.push({ userId: trainer.directoryId, email: trainer.email, course: trainer.course, action: existing ? 'updated' : 'created', status: user.status });
  }
  console.log(JSON.stringify({ imported: results.length, trainers: results }, null, 2));
}

main().catch(error => {
  console.error(`Bangalore trainer user import failed: ${error.message}`);
  process.exitCode = 1;
});
