import { handlePull } from '../../server/handlers.js';
import { vercelRoute } from '../../server/vercel.js';

/** GET /api/sync/pull?patient_id=…&since=…: changes after a cursor. */
export default vercelRoute(handlePull);
