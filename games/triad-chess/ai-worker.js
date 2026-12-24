importScripts('engine.js?v=20261224-1');
self.onmessage=e=>{try{self.postMessage({token:e.data.token,move:Triad.chooseAI(e.data.state,e.data.state.difficulty)})}catch(err){self.postMessage({token:e.data.token,error:String(err)})}};
