/**
 * @template K, V
 * @param {Map<K, V>} map
 * @param {(value: V, key: K) => boolean} predicate
 * @returns {Map<K, V>}
 */
export function map_filter(map, predicate) {
    return new Map([...map].filter(([key, value]) => predicate(value, key)));
}
export function map_includes(map, value) {
    return [...map.values()].includes(value);
}
export function map_reduce(map, reducer, initial_value) {
    return [...map].reduce((accumulator, [key, value]) => reducer(accumulator, value, key), initial_value);
}
export function map_map(map, mapper) {
    return new Map([...map].map(([key, value]) => [key, mapper(value, key)]));
}
