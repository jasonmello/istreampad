// A pretend OBS Studio that speaks obs-websocket v5 (JSON or MessagePack, like OBS), for trying iStreamPad without OBS
// and for the README screenshots. No password. Run: npm run demo:obs  (port 4455, or PORT=...)
// Then in iStreamPad → Connect, keep host 127.0.0.1 and the same port.
import { fileURLToPath } from 'node:url';
import { decode, encode } from '@msgpack/msgpack';
import { WebSocketServer } from 'ws';

export function startDemoObs({ port = 4455, log = () => {} } = {}) {
  const state = {
    streaming: false,
    recording: false,
    recordPaused: false,
    replayBuffer: false,
    virtualCam: false,
    scene: 'Camera',
    scenes: ['Camera', 'Screen', 'Be right back', 'Just chatting'],
    inputs: { 'Mic/Aux': false, 'Desktop Audio': false, Music: false, Webcam: null },
  };
  const clients = new Set();
  // Each socket talks the subprotocol it asked for: obswebsocket.json or obswebsocket.msgpack.
  const send = (ws, obj) => ws.send(ws.protocol === 'obswebsocket.msgpack' ? encode(obj) : JSON.stringify(obj));
  const emit = (eventType, eventData = {}) => {
    for (const c of clients) send(c, { op: 5, d: { eventType, eventIntent: 1, eventData } });
  };
  const output = (key, event, active) => {
    state[key] = active;
    emit(event, { outputActive: active, outputState: active ? 'OBS_WEBSOCKET_OUTPUT_STARTED' : 'OBS_WEBSOCKET_OUTPUT_STOPPED' });
  };

  const handlers = {
    GetStreamStatus: () => ({ outputActive: state.streaming }),
    GetRecordStatus: () => ({ outputActive: state.recording, outputPaused: state.recordPaused }),
    GetReplayBufferStatus: () => ({ outputActive: state.replayBuffer }),
    GetVirtualCamStatus: () => ({ outputActive: state.virtualCam }),
    GetCurrentProgramScene: () => ({ currentProgramSceneName: state.scene, sceneName: state.scene }),
    GetSceneList: () => ({ currentProgramSceneName: state.scene, scenes: [...state.scenes].reverse().map((sceneName, i) => ({ sceneName, sceneIndex: i })) }),
    GetInputList: () => ({ inputs: Object.keys(state.inputs).map((inputName) => ({ inputName })) }),
    GetInputMute: ({ inputName }) => {
      const v = state.inputs[inputName];
      if (typeof v !== 'boolean') throw Object.assign(new Error('The specified input does not support audio.'), { code: 604 });
      return { inputMuted: v };
    },
    ToggleInputMute: ({ inputName }) => {
      const v = state.inputs[inputName];
      if (typeof v !== 'boolean') throw Object.assign(new Error(`No source was found by the name of \`${inputName}\`.`), { code: 600 });
      state.inputs[inputName] = !v;
      emit('InputMuteStateChanged', { inputName, inputMuted: !v });
      return { inputMuted: !v };
    },
    SetCurrentProgramScene: ({ sceneName }) => {
      if (!state.scenes.includes(sceneName)) throw Object.assign(new Error(`No source was found by the name of \`${sceneName}\`.`), { code: 600 });
      state.scene = sceneName;
      emit('CurrentProgramSceneChanged', { sceneName });
      return {};
    },
    ToggleStream: () => (output('streaming', 'StreamStateChanged', !state.streaming), { outputActive: state.streaming }),
    StartStream: () => (output('streaming', 'StreamStateChanged', true), {}),
    StopStream: () => (output('streaming', 'StreamStateChanged', false), {}),
    ToggleRecord: () => {
      output('recording', 'RecordStateChanged', !state.recording);
      if (!state.recording) state.recordPaused = false;
      return { outputActive: state.recording };
    },
    StartRecord: () => (output('recording', 'RecordStateChanged', true), {}),
    StopRecord: () => (output('recording', 'RecordStateChanged', false), {}),
    ToggleRecordPause: () => {
      if (!state.recording) throw Object.assign(new Error('Recording is not active.'), { code: 501 });
      state.recordPaused = !state.recordPaused;
      emit('RecordStateChanged', { outputActive: true, outputState: state.recordPaused ? 'OBS_WEBSOCKET_OUTPUT_PAUSED' : 'OBS_WEBSOCKET_OUTPUT_RESUMED' });
      return {};
    },
    ToggleReplayBuffer: () => (output('replayBuffer', 'ReplayBufferStateChanged', !state.replayBuffer), {}),
    SaveReplayBuffer: () => {
      if (!state.replayBuffer) throw Object.assign(new Error('Replay buffer is not active.'), { code: 501 });
      return {};
    },
    ToggleVirtualCam: () => (output('virtualCam', 'VirtualcamStateChanged', !state.virtualCam), {}),
  };

  const wss = new WebSocketServer({ port, host: '127.0.0.1', handleProtocols: (protocols) =>
      protocols.has('obswebsocket.json') ? 'obswebsocket.json' : protocols.has('obswebsocket.msgpack') ? 'obswebsocket.msgpack' : false,
  });
  wss.on('connection', (ws) => {
    send(ws, { op: 0, d: { obsWebSocketVersion: '5.5.0 (demo)', rpcVersion: 1 } });
    ws.on('message', (raw, isBinary) => {
      let m;
      try {
        m = isBinary ? decode(raw) : JSON.parse(String(raw));
      } catch {
        return ws.close(4000, 'Bad message');
      }
      if (m.op === 1) {
        clients.add(ws);
        send(ws, { op: 2, d: { negotiatedRpcVersion: 1 } });
        log('client identified');
      } else if (m.op === 6) {
        const { requestType, requestId, requestData = {} } = m.d ?? {};
        const h = handlers[requestType];
        let d;
        try {
          if (!h) throw Object.assign(new Error(`Unknown request: ${requestType}`), { code: 204 });
          d = { requestType, requestId, requestStatus: { result: true, code: 100 }, responseData: h(requestData) };
        } catch (e) {
          d = { requestType, requestId, requestStatus: { result: false, code: e.code ?? 600, comment: e.message } };
        }
        send(ws, { op: 7, d });
        log(`${requestType} ${d.requestStatus.result ? 'ok' : `failed: ${d.requestStatus.comment}`}`);
      }
    });
    ws.on('close', () => clients.delete(ws));
  });

  return {
    state,
    emit,
    /** Changes state as if done in OBS itself, and tells clients. */
    set: {
      streaming: (v) => output('streaming', 'StreamStateChanged', v),
      recording: (v) => output('recording', 'RecordStateChanged', v),
      replayBuffer: (v) => output('replayBuffer', 'ReplayBufferStateChanged', v),
      virtualCam: (v) => output('virtualCam', 'VirtualcamStateChanged', v),
      scene: (sceneName) => handlers.SetCurrentProgramScene({ sceneName }),
      muted: (inputName, inputMuted) => {
        state.inputs[inputName] = inputMuted;
        emit('InputMuteStateChanged', { inputName, inputMuted });
      },
    },
    ready: new Promise((ok, fail) => {
      wss.once('listening', ok);
      wss.once('error', fail);
    }),
    close: () => new Promise((ok) => wss.close(() => ok())),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? 4455);
  const obs = startDemoObs({ port, log: (m) => console.log(`[demo-obs] ${m}`) });
  obs.ready.then(
    () => console.log(`[demo-obs] Pretend OBS on ws://127.0.0.1:${port} (no password). Ctrl+C to stop.`),
    (e) => {
      console.error(`[demo-obs] ${e.code === 'EADDRINUSE' ? `Port ${port} is taken (is OBS open?). Try PORT=4466 npm run demo:obs` : e.message}`);
      process.exit(1);
    },
  );
}
