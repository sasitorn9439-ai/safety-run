import { dailyLeaderboard } from '../server/handlers.js';
import { productionStore, route } from '../server/runtime.js';

export default route('GET', req => dailyLeaderboard(productionStore(), req.query?.id, req.query?.day));
