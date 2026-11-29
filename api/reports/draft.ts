import { handleModelDraft } from '../../server/reports.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/reports/draft: language-model draft from coded facts (nothing stored). */
export default vercelRoute(handleModelDraft);
