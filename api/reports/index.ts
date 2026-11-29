import { handleCreateReport } from '../../server/reports.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/reports: request a report for a date range (idempotent by report id). */
export default vercelRoute(handleCreateReport);
