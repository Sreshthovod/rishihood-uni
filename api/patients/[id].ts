import { handlePatient } from '../../server/handlers.js';
import { vercelRoute } from '../../server/vercel.js';

/** GET / PATCH /api/patients/:id */
export default vercelRoute(handlePatient);
