import { animalKingdom } from './animal-kingdom.js';
import { clockwork } from './clockwork.js';
import { provingGrounds } from './proving-grounds.js';
import { sporadia } from './sporadia.js';
import { tidehunters } from './tidehunters.js';

// Every playable faction, by id. New factions are added here.
export const FACTIONS = { [clockwork.id]: clockwork, [sporadia.id]: sporadia, [animalKingdom.id]: animalKingdom, [tidehunters.id]: tidehunters, [provingGrounds.id]: provingGrounds };
