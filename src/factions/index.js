import { clockwork } from './clockwork.js';
import { provingGrounds } from './proving-grounds.js';

// Every playable faction, by id. New factions are added here.
export const FACTIONS = { [clockwork.id]: clockwork, [provingGrounds.id]: provingGrounds };
