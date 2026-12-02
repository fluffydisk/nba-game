import { randomBytes } from 'node:crypto';
import { pickPair, playerById } from './catalog.js';

export function registerDuel(io) {
  let waiting;
  const rooms = new Map();
  const matches = new Map();

  function clearLobby(socket) {
    if (waiting === socket) waiting = undefined;
    if (socket.data.code) rooms.delete(socket.data.code);
    delete socket.data.code;
  }

  function publish(match, feedback) {
    for (const socket of match.sockets) {
      const opponent = match.sockets.find(other => other !== socket);
      socket.emit('duel:state', {
        phase: match.winner ? 'finished' : 'playing', teams: match.pair.teams,
        turn: match.turn, score: match.scores.get(socket.id), opponentScore: match.scores.get(opponent.id),
        target: match.target, attempts: 2 - match.wrong.get(socket.id),
        voted: match.votes.has(socket.id), opponentVoted: match.votes.has(opponent.id),
        won: match.winner ? match.winner === socket.id : undefined, feedback
      });
    }
  }

  function finish(match, winner, feedback) {
    match.winner = winner;
    for (const socket of match.sockets) matches.delete(socket.id);
    publish(match, feedback);
  }

  function start(first, second, target) {
    const sockets = [first, second];
    const match = { sockets, target, pair: pickPair(), turn: 1, votes: new Set(),
      scores: new Map(sockets.map(socket => [socket.id, 0])), wrong: new Map(sockets.map(socket => [socket.id, 0])) };
    for (const socket of sockets) {
      clearLobby(socket);
      matches.set(socket.id, match);
    }
    publish(match);
  }

  function advance(match, feedback) {
    match.pair = pickPair(match.pair);
    match.turn++;
    match.votes.clear();
    for (const socket of match.sockets) match.wrong.set(socket.id, 0);
    publish(match, feedback);
  }

  io.on('connection', socket => {
    const idle = () => !matches.has(socket.id);
    const status = (phase, extras = {}) => socket.emit('duel:state', { phase, ...extras });
    const error = message => socket.emit('duel:error', message);
    let nextGuessAt = 0;

    socket.on('duel:queue', () => {
      if (!idle() || waiting === socket) return;
      clearLobby(socket);
      if (waiting?.connected) start(waiting, socket, 4);
      else {
        waiting = socket;
        status('waiting');
      }
    });

    socket.on('duel:create', length => {
      if (!idle() || ![1, 3, 5, 7].includes(length)) return;
      clearLobby(socket);
      let code;
      do { code = randomBytes(4).toString('hex').toUpperCase(); } while (rooms.has(code));
      socket.data.code = code;
      rooms.set(code, { host: socket, target: Math.ceil(length / 2) });
      status('room', { code });
    });

    socket.on('duel:join', raw => {
      if (!idle() || typeof raw !== 'string') return;
      const room = rooms.get(raw.trim().toUpperCase());
      if (!room?.host.connected || room.host === socket) return error('Room not found.');
      start(room.host, socket, room.target);
    });

    socket.on('duel:play', action => {
      const match = matches.get(socket.id);
      if (!match || action?.turn !== match.turn || !['guess', 'skip'].includes(action.action)) return;
      if (action.action === 'guess') {
        const player = playerById(action.playerId);
        if (!player || match.wrong.get(socket.id) >= 2 || Date.now() < nextGuessAt) return;
        nextGuessAt = Date.now() + 300;
        if (match.pair.answers.has(player.id)) {
          const score = match.scores.get(socket.id) + 1;
          match.scores.set(socket.id, score);
          if (score === match.target) finish(match, socket.id, player.name + ' · correct');
          else advance(match, player.name + ' · correct');
          return;
        }
        match.wrong.set(socket.id, match.wrong.get(socket.id) + 1);
      } else {
        match.votes.add(socket.id);
      }
      if (match.sockets.every(player => match.votes.has(player.id) || match.wrong.get(player.id) >= 2)) {
        advance(match, 'Round skipped.');
      } else {
        publish(match, action.action === 'guess' ? 'Incorrect guess.' : 'Skip vote recorded.');
      }
    });

    function leave() {
      clearLobby(socket);
      const match = matches.get(socket.id);
      if (match) finish(match, match.sockets.find(other => other !== socket).id, 'A player left the match.');
    }

    socket.on('duel:leave', () => { leave(); status('idle'); });
    socket.on('disconnect', leave);
  });
}
