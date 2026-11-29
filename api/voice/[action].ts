import { handleVoice } from '../../server/voice.js';
import { vercelRoute } from '../../server/vercel.js';

/** POST /api/voice/turn (Gemini hears one recorded answer) and POST /api/voice/speak (SNEHA's voice for a text). */
export default vercelRoute(handleVoice, { maxBodyBytes: 2_500_000 });
