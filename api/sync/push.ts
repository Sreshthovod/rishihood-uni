import { handlePush } from '../../server/handlers.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/sync/push: idempotent upload of raw activity records. */
export default vercelRoute(handlePush);
