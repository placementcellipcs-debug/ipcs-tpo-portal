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
