import { translate } from '../backend/server/translationGateway.mjs';
import {
  failureResponse,
  jsonResponse,
  methodNotAllowed,
  readRequestJson,
  rejectCrossSite,
} from '../backend/server/vercelAdapter.mjs';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return methodNotAllowed(['POST']);
    try {
      rejectCrossSite(request);
      const data = await translate(await readRequestJson(request));
      return jsonResponse(200, data);
    } catch (error) {
      return failureResponse(error);
    }
  },
};
