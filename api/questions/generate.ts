import { handleGenerateQuestions } from '../../server/questions.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/questions/generate: conversation question suggestions (caregiver consent required). */
export default vercelRoute(handleGenerateQuestions);
