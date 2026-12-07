const test = require('node:test');
const assert = require('node:assert/strict');
const mysqlEvents = require('../src/mysqlEventsService');

test('event recipients find an active branch manager from the production User table fields', async () => {
  const manager = {
    Email: 'kochibranchmanager@example.invalid',
    Name: 'Synthetic Kochi Manager',
    Role: 'Branch Manager',
    Sitting_Branch: 'Kochi',
    Assigned_Branches: 'Kochi',
    Status: 'Active',
  };
  const connection = {
    execute: async sql => [sql.includes('`User`') ? [manager] : [], []],
  };

  const recipients = await mysqlEvents.eventRecipients({ branch: 'Kochi', connection });

  assert.equal(recipients.branchManager, manager.Email);
  assert.deepEqual(recipients.branchManagers, [manager.Email]);
});

test('all-branch Talentino notices resolve every active branch manager', async () => {
  const managers = ['Kochi', 'Bangalore'].map(branch => ({
    Email: `${branch.toLowerCase()}-manager@example.invalid`,
    Name: `${branch} Manager`,
    Role: 'Branch Manager',
    Sitting_Branch: branch,
    Assigned_Branches: branch,
    Status: 'Active',
  }));
  const connection = {
    execute: async sql => [sql.includes('`User`') ? managers : [], []],
  };

  const recipients = await mysqlEvents.eventRecipients({ branch: 'All Branches', includeAll: true, connection });

  assert.deepEqual(recipients.branchManagers, managers.map(row => row.Email));
});
