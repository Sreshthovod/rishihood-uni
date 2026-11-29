import { handleCreatePatient } from '../../server/handlers.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/patients: create a patient owned by the caller. */
export default vercelRoute(handleCreatePatient);
