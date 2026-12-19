// The board / visual engine: everything drawn rather than read.
//   story boards ("**On the board:** a → b → c")       storyScenes
//   causation chains and the rebuild-the-chain puzzle   chainBlocks, chainSteps
//   one-line chains / concept trees                      chainLine, loadChains
//   subject big-picture views (polity building, money machine, map layers)  BIG
//   places on maps (gazetteer, chapter maps)             loadPlaces, tagPlaces, placeInfo
// Server-side. validateChain()/validateBoard() are pure and feed the note checker.
export { storyScenes, chainBlocks, chainSteps, chainLine, loadChains } from './notes.js';
export { BIG } from './bigPicture.js';
export { loadPlaces, tagPlaces, placeInfo } from './places.js';
export { validateChain, validateBoard } from './boardRules.js';
