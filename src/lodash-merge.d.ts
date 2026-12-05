// lodash.merge ships no types of its own (and @types/lodash.merge isn't installed). Typed loosely, as it always was -
// the theme and config it builds are typed where they're used
declare module 'lodash.merge' {
    function merge(object: any, ...sources: any[]): any;
    export default merge;
}
