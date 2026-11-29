import { handleMe } from '../server/handlers.js';
import { vercelRoute } from '../server/vercel.js';

/** GET /api/me: the signed-in user and the patients they can access. */
export default vercelRoute(handleMe);
