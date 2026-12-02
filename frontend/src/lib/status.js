/** Human labels for orchestrator statuses. */
const STATUS_LABEL = {
  idle: 'Ready', ready: 'Ready', planning: 'Planning', architecting: 'Planning', plan_review: 'Plan ready', approved: 'Approved',
  executing: 'Building', generating: 'Writing code', fixing: 'Fixing', installing: 'Installing', testing: 'Testing',
  completed: 'Done', fixed: 'Fixed', paused: 'Paused', failed: 'Failed', error: 'Error', warning: 'Needs attention',
  cancelled: 'Stopped', ingesting: 'Indexing codebase', scaffolding: 'Scaffolding', verifying: 'Verifying', setup: 'Setting up',
};
export const statusLabel = (s) => STATUS_LABEL[s] || (s ? s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ') : 'Ready');

