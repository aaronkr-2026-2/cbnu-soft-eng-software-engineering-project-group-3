import { getLanguages } from '../../backend/server/translationGateway.mjs';
import {
  failureResponse,
  jsonResponse,
  LANGUAGES_CACHE_CONTROL,
  methodNotAllowed,
  rejectCrossSite,
} from '../../backend/server/vercelAdapter.mjs';

export default {
  async fetch(request) {
    if (request.method !== 'GET') return methodNotAllowed(['GET']);
    try {
      rejectCrossSite(request);
      const url = new URL(request.url);
      const data = await getLanguages(url.searchParams.get('model'));
      return jsonResponse(200, data, {
        'Cache-Control': LANGUAGES_CACHE_CONTROL,
      });
    } catch (error) {
      return failureResponse(error);
    }
  },
};
