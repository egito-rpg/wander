/** The one connection to Wander Data, shared by the Editor and the development-only live check. */
import { SheetsAdapter } from './adapter.ts';
import { callSheets } from './connection.ts';
import { sheetsTransport } from './transport.ts';

export const transport = sheetsTransport(callSheets);
export const sheetsAdapter = new SheetsAdapter(transport);
