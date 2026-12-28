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

    constructor(x: number=0, y: number=0) {
        this.x = x;
        this.y = y;
    }

    *[Symbol.iterator]() {
        yield this.x;
        yield this.y;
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
    static scale(v: Vector2D, s: number): Vector2D;
    static scale(v: Vector2D, sx: number, sy: number): Vector2D;
    static scale(v: Vector2D, sx: number, sy = sx): Vector2D {
        return new Vector2D(v.x * sx, v.y * sy);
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
    static scale_bounding_box(box: { min: Vector2D; max: Vector2D }, scale_ratio=new Vector2D(1, 1), pivot_ratio=new Vector2D(0.5, 0.5)) {
        const box_size = box.max.sub(box.min);
        const center = box.min.add(box_size.scale(pivot_ratio.x, pivot_ratio.y));

        const new_size = box_size.scale(scale_ratio.x, scale_ratio.y);
        const new_min = center.sub(new_size.scale(pivot_ratio.x, pivot_ratio.y));
        const new_max = center.add(new_size.scale(1 - pivot_ratio.x, 1 - pivot_ratio.y));
        return { min: new_min, max: new_max };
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
    static to_svg_point(v: Vector2D, white_space=true) {
        return `${v.x},${v.y}` + (white_space ? " " : "");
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
    scale(s: number): Vector2D;
    scale(sx: number, sy: number): Vector2D;
    scale(sx: number, sy = sx): Vector2D {
        return Vector2D.scale(this, sx, sy);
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
    to_svg_point(white_space=true) {
        return Vector2D.to_svg_point(this, white_space);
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
