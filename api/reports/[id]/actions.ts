import { handleReportAction } from '../../../server/reports.js';
import { vercelRoute } from '../../../server/vercel.js';

/** POST /api/reports/:id/actions: review, revise, approve or edit. */
export default vercelRoute(handleReportAction);
