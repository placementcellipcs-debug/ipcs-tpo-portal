const test = require('node:test');
const assert = require('node:assert/strict');
const mysqlEvents = require('../src/mysqlEventsService');

test('event recipients find an active branch manager from position and stored branch assignments', async () => {
  const manager = {
    email: 'kochibranchmanager@example.invalid',
    normalized_email: 'kochibranchmanager@example.invalid',
    full_name: 'Synthetic Kochi Manager',
    role: 'staff',
    position_title: 'Branch Manager',
    sitting_branch: '',
    metadata: JSON.stringify({
      fields: { Role: 'Staff', Position: 'Branch Manager', Assigned_Branches: 'Kochi, Kaloor' },
      rawAssignedBranches: ['Kochi', 'Kaloor'],
    }),
  };
  const connection = {
    execute: async sql => [sql.includes('user_branch_assignments') ? [] : [manager]],
  };

  const recipients = await mysqlEvents.eventRecipients({ branch: 'Kochi', connection });

  assert.equal(recipients.branchManager, manager.email);
  assert.deepEqual(recipients.branchManagers, [manager.email]);
});
