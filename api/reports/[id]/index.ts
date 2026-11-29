import { handleGetReport } from '../../../server/reports.js';
import { vercelRoute } from '../../../server/vercel.js';

/** GET /api/reports/:id */
export default vercelRoute(handleGetReport);
