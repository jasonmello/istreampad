# Third-party notices

## PadNook

iStreamPad adapts ideas and small pieces from [PadNook](https://github.com/AgaresFX/PadNook):
the config model (profiles, pages, keys on a grid), the grid placement idea (`shared/src/layout.ts`),
the LAN-only address filter (`agent/src/core/lan.ts`), the pairing flow (`agent/src/core/pairing.ts`),
the list of OBS actions and states, and the color palette (`webapp/src/styles.css`).
All of it was rewritten in TypeScript for iStreamPad, which is licensed under GPL-3.0-or-later (see `LICENSE`). PadNook is distributed under this license, which still applies to the parts adapted from it:

```
MIT License

Copyright (c) 2026 AgaresFX

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## npm packages

Runtime dependencies (obs-websocket-js, ws, qrcode, @nut-tree-fork/nut-js, React, zustand, lucide-react, Electron)
keep their own licenses, listed in each package under `node_modules`.
