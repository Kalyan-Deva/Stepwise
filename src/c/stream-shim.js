// Browser shim for Node's `stream` module. The only consumer in our bundle is
// the `printf` package, which does `args[0] instanceof require('stream').Stream`
// to detect the `printf(stream, fmt, …)` overload. JSCPP never passes a stream,
// so we just need `Stream` to be a constructor for `instanceof` to return false
// instead of throwing.
export class Stream {}
export default { Stream };
