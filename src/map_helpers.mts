/**
 * @template K, V
 * @param {Map<K, V>} map
 * @param {(value: V, key: K) => boolean} predicate
 * @returns {Map<K, V>}
 */
export function map_filter<K, V>(map: Map<K, V>, predicate: (value: V, key: K) => boolean): Map<K, V> {
    return new Map(
        [...map].filter(([key, value]) => predicate(value, key))
    );
}

export function map_includes<K, V>(map: Map<K, V>, value: V): boolean {
    return [...map.values()].includes(value);
}

export function map_reduce<K, V, A>(map: Map<K, V>, reducer: (accumulator: A, value: V, key: K) => A, initial_value: A): A {
    return [...map].reduce((accumulator, [key, value]) => reducer(accumulator, value, key), initial_value);
}

export function map_map<K, V, U>(map: Map<K, V>, mapper: (value: V, key: K) => U): Map<K, U> {
    return new Map(
        [...map].map(([key, value]): [K, U] => [key, mapper(value, key)])
    );
}