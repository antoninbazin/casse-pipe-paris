// Réglages du multijoueur pour la version hébergée chez toi.
//   mode 'auto'  : essaie d'abord un relais sur le même site (/relay, fourni par server/server.js), sinon passe en pair-à-pair
//   mode 'p2p'   : pair-à-pair uniquement (hébergement statique : Vercel, Netlify, GitHub Pages…)
//   mode 'relay' : relais uniquement ; mets son adresse dans relay si le site est hébergé ailleurs que le relais
window.CP_NET = {
  mode: 'p2p',
  relay: '',            // exemple : 'wss://casse-pipe-relais.onrender.com/relay'
  peer: null            // options PeerJS (serveur de mise en relation, serveurs TURN) ; null = service public peerjs.com
};
