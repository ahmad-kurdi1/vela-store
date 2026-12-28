import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(configDir, '..', '..', '.env');

// Load backend/.env regardless of the current working directory. Existing
// process environment variables still take precedence over the file.
dotenv.config({ path: envPath, quiet: true });
