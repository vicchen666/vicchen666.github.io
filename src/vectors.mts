const TAU = Math.PI * 2;
// Errors
enum VectorError {
    DifferentLength = "Vectors must have the same length",
    Not2D = "Vectors must be 2D",
}

type Vector2DIntersectionResult = Vector2D | "infinite" | "none";

export class Vector2D {
    x: number;
    y: number;

    constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
    }

    static from_array(arr: [number, number]) {
        return new Vector2D(arr[0]!, arr[1]!);
    }
    static to_array(v: Vector2D): [number, number] {
        return [v.x, v.y];
    }
    static add(a: Vector2D, b: Vector2D) {
        return new Vector2D(a.x + b.x, a.y + b.y);
    }
    static sub(a: Vector2D, b: Vector2D) {
        return new Vector2D(a.x - b.x, a.y - b.y);
    }
    static scale(v: Vector2D, s: number) {
        return new Vector2D(v.x * s, v.y * s);
    }
    static dot(a: Vector2D, b: Vector2D) {
        return a.x * b.x + a.y * b.y;
    }
    static len(v: Vector2D) {
        return Math.sqrt(v.x ** 2 + v.y ** 2);
    }
    static unit(v: Vector2D) {
        const length = this.len(v);
        if (length === 0) throw new Error(VectorError.Not2D);
        return new Vector2D(v.x / length, v.y / length);
    }
    static rotate(v: Vector2D, d: number) {
        const rad = d * TAU / 360;
        return new Vector2D(
            v.x * Math.cos(rad) - v.y * Math.sin(rad),
            v.x * Math.sin(rad) + v.y * Math.cos(rad)
        );
    }
    static round(v: Vector2D, precision=0) {
        const factor = 10 ** precision;
        return new Vector2D(
            Math.round(v.x * factor) / factor,
            Math.round(v.y * factor) / factor
        );
    }
    static angle_between(v1: Vector2D, v2: Vector2D, directed=false) {
        const dot_product = this.dot(v1, v2);
        const len_product = this.len(v1) * this.len(v2);
        if (len_product === 0) return 0;
        const cos_theta = Math.min(Math.max(dot_product / len_product, -1), 1);
        const angle = Math.acos(cos_theta) * 360 / TAU;
        if (directed) {
            const cross_product = v1.x * v2.y - v1.y * v2.x;
            if (cross_product < 0) {
                return 360 - angle;
            }
        }
        return angle;
    }
    static get_bounding_box(points: Vector2D[]) {
        if (points.length === 0) return null;
        let min_x = points[0]!.x;
        let max_x = points[0]!.x;
        let min_y = points[0]!.y;
        let max_y = points[0]!.y;
        for (const point of points) {
            if (point.x < min_x) min_x = point.x;
            if (point.x > max_x) max_x = point.x;
            if (point.y < min_y) min_y = point.y;
            if (point.y > max_y) max_y = point.y;
        }
        return { min: new Vector2D(min_x, min_y), max: new Vector2D(max_x, max_y) };
    }
    static polar_to_cartesian(r: number, theta: number) {
        const rad = theta * TAU / 360;
        return new Vector2D(r * Math.cos(rad), r * Math.sin(rad));
    }
    static cartesian_to_polar(v: Vector2D) {
        const r = Math.sqrt(v.x ** 2 + v.y ** 2);
        const theta = Math.atan2(v.y, v.x) * 360 / TAU;
        return { r, theta };
    }
    static lineq2(a: Vector2D, b: Vector2D, c: Vector2D): Vector2DIntersectionResult {
        const delta = a.x * b.y - a.y * b.x;
        const delta_x = c.x * b.y - c.y * b.x;
        const delta_y = a.x * c.y - a.y * c.x;
        if (delta === 0) {
            if (delta_x === 0) {
                return "infinite";
            } else {
                return "none";
            }
        }
        return new Vector2D(delta_x / delta, delta_y / delta);
    }
    static line_intersection(point_a: Vector2D, vec_a: Vector2D, point_b: Vector2D, vec_b: Vector2D): Vector2DIntersectionResult {
        const start_to_end = this.sub(point_b, point_a);
        const vec_ratio = this.lineq2(vec_a, this.scale(vec_b, -1), start_to_end);
        if (vec_ratio === "infinite") return vec_ratio;
        if (vec_ratio === "none") return vec_ratio;
        return this.add(point_a, this.scale(vec_a, vec_ratio.x));
    }
    static ray_intersection(point_a: Vector2D, vec_a: Vector2D, point_b: Vector2D, vec_b: Vector2D): Vector2DIntersectionResult {
        const start_to_end = this.sub(point_b, point_a);
        const vec_ratio = this.lineq2(vec_a, this.scale(vec_b, -1), start_to_end);
        if (vec_ratio === "infinite") return vec_ratio;
        if (vec_ratio === "none") return vec_ratio;
        if (vec_ratio.x < 0 || vec_ratio.y < 0) return "none";
        return this.add(point_a, this.scale(vec_a, vec_ratio.x));
    }
    static ray_seg_intersection(point_a: Vector2D, vec_a: Vector2D, start_b: Vector2D, end_b: Vector2D): Vector2DIntersectionResult {
        const vec_ratio = this.lineq2(vec_a, this.scale(this.sub(end_b, start_b), -1), this.sub(start_b, point_a));
        if (vec_ratio === "infinite") return vec_ratio;
        if (vec_ratio === "none") return vec_ratio;
        if (vec_ratio.x < 0 || vec_ratio.y < 0 || vec_ratio.y > 1) return "none";
        return this.add(point_a, this.scale(vec_a, vec_ratio.x));
    }
    static seg_intersection(start_a: Vector2D, end_a: Vector2D, start_b: Vector2D, end_b: Vector2D): Vector2DIntersectionResult {
        const vec_ratio = this.lineq2(this.sub(end_a, start_a), this.scale(this.sub(end_b, start_b), -1), this.sub(start_b, start_a));
        if (vec_ratio === "infinite") return vec_ratio;
        if (vec_ratio === "none") return vec_ratio;
        if (vec_ratio.x < 0 || vec_ratio.x > 1 || vec_ratio.y < 0 || vec_ratio.y > 1) return "none";
        return this.add(start_a, this.scale(this.sub(end_a, start_a), vec_ratio.x));
    }
    static point_to_line_point(point: Vector2D, origin: Vector2D, dir: Vector2D) {
        if (this.len(dir) === 0) return origin;
        const v = this.sub(point, origin);
        const unit_dir = this.unit(dir);
        const proj = this.scale(unit_dir, this.dot(v, unit_dir));
        return this.add(origin, proj);
    }
    static point_to_line_dist(point: Vector2D, origin: Vector2D, dir: Vector2D) {
        const line_point = this.point_to_line_point(point, origin, dir);
        return this.len(this.sub(point, line_point));
    }
    static point_to_seg_point(point: Vector2D, start: Vector2D, end: Vector2D) {
        const seg_vec = this.sub(end, start);
        if (this.len(seg_vec) === 0) return start;
        const to_start = this.sub(point, start);
        if (this.dot(to_start, seg_vec) < 0) return start;
        if (this.dot(this.sub(point, end), this.sub(start, end)) < 0) return end;
        return this.point_to_line_point(point, start, seg_vec);
    }
    static point_to_seg_dist(point: Vector2D, start: Vector2D, end: Vector2D) {
        return this.len(this.sub(point, this.point_to_seg_point(point, start, end)));
    }

    to_array() {
        return Vector2D.to_array(this);
    }
    add(v: Vector2D) {
        return Vector2D.add(this, v);
    }
    sub(v: Vector2D) {
        return Vector2D.sub(this, v);
    }
    scale(s: number) {
        return Vector2D.scale(this, s);
    }
    dot(v: Vector2D) {
        return Vector2D.dot(this, v);
    }
    len() {
        return Vector2D.len(this);
    }
    unit() {
        return Vector2D.unit(this);
    }
    rotate(d: number) {
        return Vector2D.rotate(this, d);
    }
    round(precision=0) {
        return Vector2D.round(this, precision);
    }
    angle_between(v: Vector2D, directed=false) {
        return Vector2D.angle_between(this, v, directed);
    }
    cartesian_to_polar() {
        return Vector2D.cartesian_to_polar(this);
    }
    point_to_line_point(origin: Vector2D, dir: Vector2D) {
        return Vector2D.point_to_line_point(this, origin, dir);
    }
    point_to_line_dist(origin: Vector2D, dir: Vector2D) {
        return Vector2D.point_to_line_dist(this, origin, dir);
    }
    point_to_seg_point(start: Vector2D, end: Vector2D) {
        return Vector2D.point_to_seg_point(this, start, end);
    }
    point_to_seg_dist(start: Vector2D, end: Vector2D) {
        return Vector2D.point_to_seg_dist(this, start, end);
    }

}

// Vectors
export function add(a: number[], b: number[]) {
    if (a.length !== b.length) throw new Error(VectorError.DifferentLength);
    return a.map((val, i) => val + b[i]!);
}
export function sub(a: number[], b: number[]) {
    if (a.length !== b.length) throw new Error(VectorError.DifferentLength);
    return a.map((val, i) => val - b[i]!);
}
export function scale(v: number[], s: number) {
    return v.map(val => val * s);
}
export function dot(a: number[], b: number[]) {
    if (a.length !== b.length) throw new Error(VectorError.DifferentLength);
    return a.map((val, i) => val * b[i]!).reduce((result, val) => result + val);
}
export function len(v: number[]) {
    if (v.length === 0) return 0;
    return Math.sqrt(v.map(val => val ** 2).reduce((result, val) => result + val));
}
export function unit(v: number[]) {
    if (v.length === 0) return v;
    return scale(v, 1 / len(v));
}
/**
 * @description Returns a vector rotated counter-clockwise by `d` degrees
 * @param {[number, number]} v The vector to be rotated
 * @param {number} d The angle in degrees
 * @returns The rotated vector
 */
export function rotate(v: number[], d: number) {
    if (v.length !== 2) throw new Error(VectorError.Not2D);

    const rad = d * TAU / 360;
    return [v[0]! * Math.cos(rad) + v[1]! * -Math.sin(rad), v[0]! * Math.sin(rad) + v[1]! * Math.cos(rad)];
}
export function round(v: number[], precision=0) {
    const factor = 10 ** precision;
    return v.map(val => Math.round(val * factor) / factor);
}

// Vector tools
/**
 * Solves a system of two linear equations in the form of ax+by=c. Parameters are provided in the form of arrays of two elements
 * @returns "infinite", "none", or [x, y]
 */
export function lineq2(a: number[], b: number[], c: number[]) {
    if (a.length !== 2 || b.length !== 2 || c.length !== 2) throw new Error(VectorError.Not2D);

    const delta = a[0]! * b[1]! - a[1]! * b[0]!;
    const delta_x = c[0]! * b[1]! - c[1]! * b[0]!;
    const delta_y = a[0]! * c[1]! - a[1]! * c[0]!;
    if (delta === 0) {
        if (delta_x === 0) {
            return "infinite";
        } else {
            return "none";
        }
    }
    return [delta_x / delta, delta_y / delta];
}
// Only for 2D
export function line_intersection(point_a: number[], vec_a: number[], point_b: number[], vec_b: number[]) {
    const start_to_end = sub(point_b, point_a);
    const vec_ratio = lineq2(vec_a, scale(vec_b, -1), start_to_end);
    if (vec_ratio === "infinite") return null;
    if (vec_ratio === "none") return null;
    return add(point_a, scale(vec_a, vec_ratio[0]!));
}
// Only for 2D
export function ray_intersection(point_a: number[], vec_a: number[], point_b: number[], vec_b: number[]) {
    if (vec_a.length !== 2 || vec_b.length !== 2) throw new Error(VectorError.Not2D);

    const start_to_end = sub(point_b, point_a);
    const vec_ratio = lineq2(vec_a, scale(vec_b, -1), start_to_end);
    if (vec_ratio === "infinite") return null;
    if (vec_ratio === "none") return null;
    if (vec_ratio[0]! < 0 || vec_ratio[1]! < 0) return null;
    return add(point_a, scale(vec_a, vec_ratio[0]!))
}
// Only for 2D
export function ray_seg_intersection(point_a: number[], vec_a: number[], start_b: number[], end_b: number[]) {
    if (vec_a.length !== 2 || start_b.length !== 2 || end_b.length !== 2) throw new Error(VectorError.Not2D);

    const vec_ratio = lineq2(vec_a, scale(sub(end_b, start_b), -1), sub(start_b, point_a));
    if (vec_ratio === "infinite") return null;
    if (vec_ratio === "none") return null;
    if (vec_ratio[0]! < 0 || vec_ratio[1]! < 0 || vec_ratio[1]! > 1) return null;
    return add(point_a, scale(vec_a, vec_ratio[0]!));
}
// Only for 2D
export function seg_intersection(start_a: number[], end_a: number[], start_b: number[], end_b: number[]) {
    if (start_a.length !== 2 || end_a.length !== 2 || start_b.length !== 2 || end_b.length !== 2) throw new Error(VectorError.Not2D);

    const vec_ratio = lineq2(sub(end_a, start_a), scale(sub(end_b, start_b), -1), sub(start_b, start_a));
    if (vec_ratio === "infinite") return null;
    if (vec_ratio === "none") return null;
    if (vec_ratio[0]! < 0 || vec_ratio[0]! > 1 || vec_ratio[1]! < 0 || vec_ratio[1]! > 1) return null;
    return add(start_a, scale(sub(end_a, start_a), vec_ratio[0]!));
}
export function point_to_line_point(point: number[], origin: number[], dir: number[]) {
    if (point.length !== origin.length || point.length !== dir.length) throw new Error(VectorError.DifferentLength);

    if (len(dir) === 0) return origin;
    const v = sub(point, origin);
    const unit_dir = unit(dir);
    const proj = scale(unit_dir, dot(v, unit_dir));
    return add(origin, proj);
}
export function point_to_line_dist(point: number[], origin: number[], dir: number[]) {
    const line_point = point_to_line_point(point, origin, dir);
    return len(sub(point, line_point));
}
export function point_to_seg_point(point: number[], start: number[], end: number[]) {
    const seg_vec = sub(end, start);
    if (len(seg_vec) === 0) return start;
    const to_start = sub(point, start);
    if (dot(to_start, seg_vec) < 0) return start;
    if (dot(sub(point, end), sub(start, end)) < 0) return end;
    return point_to_line_point(point, start, seg_vec);
}
export function point_to_seg_dist(point: number[], start: number[], end: number[]) {
    return len(sub(point, point_to_seg_point(point, start, end)));
}

// Only for 2D
export function polar_to_cartesian(r: number, theta: number) {
    const rad = theta * TAU / 360;
    return [r * Math.cos(rad), r * Math.sin(rad)];
}
// Only for 2D
export function cartesian_to_polar(v: number[]) {
    if (v.length !== 2) throw new Error(VectorError.Not2D);

    const x = v[0]!;
    const y = v[1]!;
    const r = Math.sqrt(x ** 2 + y ** 2);
    const theta = Math.atan2(y, x) * 360 / TAU;
    return [r, theta];
}

export function angle_between(v1: number[], v2: number[], directed=false) {
    if (v1.length !== v2.length) throw new Error(VectorError.DifferentLength);

    const dot_product = dot(v1, v2);
    const len_product = len(v1) * len(v2);
    if (len_product === 0) return 0;
    if (directed) {
        const cross_product = v1[0]! * v2[1]! - v1[1]! * v2[0]!;
        const angle = Math.atan2(cross_product, dot_product) * 360 / TAU;
        return (angle + 360) % 360;
    }
    const cos_theta = dot_product / len_product;
    return Math.acos(Math.min(Math.max(cos_theta, -1), 1)) * 360 / TAU;
}

export function get_bounding_box(points: number[][]) {
    if (points.length === 0) return null;

    let box = { min: [] as number[], max: [] as number[] };
    for (let i = 0; i < points[0]!.length; i++) {
        box.min[i] = Math.min(...points.map(p => p[i]!));
        box.max[i] = Math.max(...points.map(p => p[i]!));
    }
    return box;
}