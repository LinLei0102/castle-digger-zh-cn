import './thirdparty/interact.min.js';


/* Encapsulation to turn interact.js into an ES6 module */

const interact = globalThis.interact;

if (interact === undefined) {
    throw new Error('thirdparty-interact.js: interact.min.js has not globalThis.interact - not an ES6 module!');
}

export {interact};
