import { handleExportReport } from '../../../server/reports.js';
import { vercelRoute } from '../../../server/vercel.js';

/** GET /api/reports/:id/export?version_id=: printable content of an approved version. */
export default vercelRoute(handleExportReport);
