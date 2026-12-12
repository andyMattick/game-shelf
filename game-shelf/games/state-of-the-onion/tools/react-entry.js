// Bundled once into vendor/react.js (tools/build.sh): React and ReactDOM as plain globals, no CDN.
import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import { flushSync } from 'react-dom';
window.React = React;
window.ReactDOM = Object.assign({}, ReactDOMClient, { flushSync });
