'use strict';
importScripts('engine.js');
self.onmessage = ({ data }) => {
  const { state, team, difficulty, seed, token } = data;
  try { self.postMessage({ token, shot: CollisionEngine.planShot(state, team, difficulty, seed) }); }
  catch (error) { self.postMessage({ token, error: String(error) }); }
};
