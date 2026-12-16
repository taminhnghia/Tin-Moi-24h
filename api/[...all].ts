import { createApiApp } from '../server/apiApp.js';

const app = createApiApp({ isServerless: true });

export default app;
