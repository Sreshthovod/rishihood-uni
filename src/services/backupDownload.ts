import { localDb } from '../data/repo';
import { exportLocalData } from '../data/repo/localMigration';

/** Saves everything SNEHA stores on this device as a JSON file the caregiver keeps. */
export async function downloadLocalBackup(): Promise<void> {
  const data = await exportLocalData(localDb, localStorage);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sneha-backup-${data.exported_at.slice(0, 19).replace(/:/g, '-')}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
