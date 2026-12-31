import $ from "jquery";
import CanvasControlBase from "../canvas_control_base.mjs";
import { Vector2D } from "../vectors.mjs";
import { reload_element_settings } from "./utils.mjs";
import * as m from "../map_helpers.mjs";
const TAU = Math.PI * 2;
export default class CanvasControl extends CanvasControlBase {
    vertices;
    beams;
    axes;
    render_order;
    next_name;
    preview_elements;
    constructor(canvas, options = { animate: false }) {
        super(canvas, options);
        // this.axes = [[Math.cos(TAU * 1/6), Math.sin(TAU * 1/6)], [-1, 0], [Math.cos(TAU * 5/6), Math.sin(TAU * 5/6)]]
        // this.axes = [[0, 1], [Math.cos(TAU * 7/12)*.5, Math.sin(TAU * 7/12)*.5], [Math.cos(TAU * 12/12), Math.sin(TAU * 12/12)]];
        // this.axes = [[0, 1], [Math.cos(TAU * 5/8)*.5, Math.sin(TAU * 5/8)*.5], [1, 0]];
        // this.axes = [[0, 1], [Math.cos(TAU * 7/12), Math.sin(TAU * 7/12)], [Math.cos(TAU * 11/12), Math.sin(TAU * 11/12)]];
        // this.axes = this.axes.map(axis => Vector2D.scale(axis, 100));
        this.vertices = new Map();
        this.beams = new Map();
        this.axes = [new Vector2D(), new Vector2D(), new Vector2D()];
        this.render_order = [];
        this.next_name = { vertex: 1, beam: 1 };
        this.preview_elements = { vertices: [], beams: [], axes: [] };
    }
    set_axes(axes) {
        this.axes = axes;
        this.settings.hover_dist.vertex = Math.max(...this.axes.map(axis => axis.len())) * 2 ** .5;
        this.settings.hover_dist.beam = Math.max(...this.axes.map(axis => axis.len()));
    }
    settings = {
        vertex_connect_length_threshold: 1e-5,
        hover_dist: { vertex: 0, beam: 0 },
        vertex_hover_dist: 0,
        beam_hover_dist: 0,
        preview_alpha: 0.5,
        axis_style: "#ffffff",
        axis_width: 5,
        hovered_style: "#add8e680",
        selected_style: "#ade6b5cc",
        outline_style: "#ffff00",
        fill_styles: {
            vertex: ["#ffffff", "#808080", "#000000"],
            beam: ["#ffffff", "#808080", "#000000"]
        },
        seal_cracks_line_width: 1,
    };
    tool_preview = {
        "select": {
            "select_element": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (this.selected_elements.selected.includes(id))
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                    this.render_frame();
                    return;
                }
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (this.selected_elements.selected.includes(id))
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
        },
        "add-vertex-click": {
            "add_vertex": (e) => {
                this.preview_elements.vertices = [];
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                this.preview_elements.vertices.push(this.create_vertex(canvas_point, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "add-vertex-beam": {
            "select_beam": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "add_vertex": (e) => {
                this.preview_elements.vertices = [];
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 2]?.destroy();
                this.preview_elements.beams = [];
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const beam = this.beams.get(this.selected_elements.selected[0]);
                const point = Vector2D.point_to_seg_point(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                let vertex;
                if (point === beam.vertices[0].position || point === beam.vertices[1].position) {
                    vertex = this.create_vertex(beam.vertices[0].position.add(beam.vertices[1].position).scale(0.5), { preview: true });
                }
                else {
                    vertex = this.create_vertex(point, { preview: true });
                }
                this.preview_elements.vertices.push(vertex);
                this.preview_elements.beams.push(this.create_beam([beam.vertices[0], vertex], beam.direction, { preview: true }));
                this.preview_elements.beams.push(this.create_beam([beam.vertices[1], vertex], beam.direction, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "extrude-vertex-vertex": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "add_vertex": (e) => {
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams = [];
                this.preview_elements.vertices = [];
                const vertex = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const unit_axes = m.map_filter(this.generate_axis_map(true), (_, key) => !vertex.beams.has(key));
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const dot_prods = m.map_map(unit_axes, axis_vec => Vector2D.dot(axis_vec, canvas_point.sub(vertex.position)));
                const nearest_axis = m.map_reduce(dot_prods, (best, value, key) => value > best.value ? { key, value } : best, { key: 0, value: -Infinity });
                // If the dot product is negative, the mouse is pointing in the opposite direction of the axis, so we don't want to select that axis
                // nearest_axis.key won't be null because the vertex with all 6 beams will not be selectable in the first place, so there will always be at least one axis to select
                if (dot_prods.get(nearest_axis.key) < 0) {
                    this.render_frame();
                    return;
                }
                ;
                const projected_direction = unit_axes.get(nearest_axis.key).scale(dot_prods.get(nearest_axis.key));
                const new_vertex = this.create_vertex(vertex.position.add(projected_direction), { preview: true });
                this.preview_elements.vertices.push(new_vertex);
                this.preview_elements.beams.push(this.create_beam([vertex, new_vertex], Math.abs(nearest_axis.key), { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "extrude-vertex-length": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_axis": (e) => {
                this.preview_elements.axes = [];
                const vertex = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const unit_axes = m.map_filter(this.generate_axis_map(true), (_, key) => !vertex.beams.has(key));
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const dot_prods = m.map_map(unit_axes, axis_vec => Vector2D.dot(axis_vec, canvas_point.sub(vertex.position)));
                const nearest_axis = m.map_reduce(dot_prods, (best, value, key) => value > best.value ? { key, value } : best, { key: 0, value: -Infinity });
                // If the dot product is negative, the mouse is pointing in the opposite direction of the axis, so we don't want to select that axis
                // nearest_axis.key won't be null because the vertex with all 6 beams will not be selectable in the first place, so there will always be at least one axis to select
                if (dot_prods.get(nearest_axis.key) < 0) {
                    this.render_frame();
                    return;
                }
                ;
                this.preview_elements.axes.push(this.create_axis(vertex, nearest_axis.key, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
            "enter_length": (e) => {
            },
        },
        "connect-vertices": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_vertex_2": (e) => {
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams = [];
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const vertex1 = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                let nearest_direction = 0;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (this.selected_elements.selected.includes(id))
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    const directions = m.map_filter(this.generate_axis_map(true), (_, key) => !vertex1.beams.has(key) && !vertex.beams.has(-key));
                    const direction = m.map_reduce(directions, (best, axis_vec, key) => {
                        const dist = Vector2D.point_to_line_dist(vertex1.position, vertex.position, axis_vec);
                        if (Vector2D.dot(vertex.position.sub(vertex1.position), axis_vec) < 0)
                            return best;
                        return dist < best.dist ? { key, dist } : best;
                    }, { key: 0, dist: Infinity });
                    if (direction.dist > this.settings.vertex_connect_length_threshold)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                    nearest_direction = direction.key;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.preview_elements.beams.push(this.create_beam([this.vertices.get(this.selected_elements.selected[0]), this.vertices.get(nearest_id)], Math.abs(nearest_direction), { preview: true }));
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
        },
        "connect-vertex-along-axes": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_axis": (e) => {
                this.preview_elements.axes = [];
                const vertex = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const unit_axes = m.map_filter(this.generate_axis_map(true), (_, key) => !vertex.beams.has(key));
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const dot_prods = m.map_map(unit_axes, axis_vec => Vector2D.dot(axis_vec, canvas_point.sub(vertex.position)));
                const nearest_axis = m.map_reduce(dot_prods, (best, value, key) => value > best.value ? { key, value } : best, { key: 0, value: -Infinity });
                if (dot_prods.get(nearest_axis.key) < 0) {
                    this.render_frame();
                    return;
                }
                ;
                this.preview_elements.axes.push(this.create_axis(vertex, nearest_axis.key, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
            "select_vertex_2": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const vertex1 = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const direction1 = this.preview_elements.axes[0].direction;
                const direction1_vec = this.generate_axis_map().get(direction1);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (this.selected_elements.selected.includes(id))
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    // Return if the axis of vertex 1 doesn't intersect with all the axis of the vertex
                    const intersecting_axes = m.map_filter(this.generate_axis_map(true), (axis, key) => {
                        if (vertex.beams.has(key))
                            return false;
                        if (Math.abs(key) === Math.abs(direction1))
                            return false;
                        const intersection = Vector2D.ray_intersection(vertex1.position, direction1_vec, vertex.position, axis);
                        if (intersection === "infinite" || intersection === "none")
                            return false;
                        if (vertex.position.sub(intersection).len() < this.settings.vertex_connect_length_threshold)
                            return false;
                        if (vertex1.position.sub(intersection).len() < this.settings.vertex_connect_length_threshold)
                            return false;
                        return true;
                    });
                    if (intersecting_axes.size === 0)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_axis_2": (e) => {
                this.preview_elements.axes[0].show = true;
                this.preview_elements.vertices = [];
                this.preview_elements.beams[this.preview_elements.beams.length - 2]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams = [];
                const vertex1 = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 2]);
                const vertex2 = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const direction1 = this.preview_elements.axes[0].direction;
                const direction1_vec = this.generate_axis_map().get(direction1);
                const unit_axes = m.map_filter(this.generate_axis_map(true), (axis_vec, key) => {
                    if (vertex2.beams.has(key))
                        return false;
                    if (Math.abs(key) === Math.abs(direction1))
                        return false;
                    const intersection = Vector2D.ray_intersection(vertex1.position, direction1_vec, vertex2.position, axis_vec);
                    if (intersection === "infinite" || intersection === "none")
                        return false;
                    if (vertex2.position.sub(intersection).len() < this.settings.vertex_connect_length_threshold)
                        return false;
                    if (vertex1.position.sub(intersection).len() < this.settings.vertex_connect_length_threshold)
                        return false;
                    return true;
                });
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const dot_prods = m.map_map(unit_axes, axis_vec => Vector2D.dot(axis_vec, canvas_point.sub(vertex2.position)));
                const nearest_axis = m.map_reduce(dot_prods, (best, value, key) => value > best.value ? { key, value } : best, { key: 0, value: -Infinity });
                if (dot_prods.get(nearest_axis.key) < 0) {
                    this.render_frame();
                    return;
                }
                ;
                this.preview_elements.axes[0].show = false;
                const intersection = Vector2D.ray_intersection(vertex1.position, direction1_vec, vertex2.position, unit_axes.get(nearest_axis.key));
                if (intersection === "infinite" || intersection === "none")
                    return;
                const new_vertex = this.create_vertex(intersection, { preview: true });
                this.preview_elements.vertices.push(new_vertex);
                this.preview_elements.beams.push(this.create_beam([vertex1, new_vertex], Math.abs(direction1), { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex2, new_vertex], Math.abs(nearest_axis.key), { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "connect-vertex-beam": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (vertex.beams.size === 6)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_axis": (e) => {
                this.preview_elements.axes = [];
                const vertex = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const unit_axes = m.map_filter(this.generate_axis_map(true), (_, key) => !vertex.beams.has(key));
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const dot_prods = m.map_map(unit_axes, axis_vec => Vector2D.dot(axis_vec, canvas_point.sub(vertex.position)));
                const nearest_axis = m.map_reduce(dot_prods, (best, value, key) => value > best.value ? { key, value } : best, { key: 0, value: -Infinity });
                if (dot_prods.get(nearest_axis.key) < 0) {
                    this.render_frame();
                    return;
                }
                ;
                this.preview_elements.axes.push(this.create_axis(vertex, nearest_axis.key, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
            "select_beam": (e) => {
                this.preview_elements.axes[0].show = true;
                this.preview_elements.vertices = [];
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 2]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 3]?.destroy();
                this.preview_elements.beams = [];
                if (this.beams.has(this.selected_elements.hovered)) {
                    this.beams.get(this.selected_elements.hovered).show = true;
                    this.beams.get(this.selected_elements.hovered).assign_vertices();
                }
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const vertex1 = this.vertices.get(this.selected_elements.selected[this.selected_elements.selected.length - 1]);
                const direction1 = this.preview_elements.axes[0].direction;
                const direction1_vec = this.generate_axis_map().get(direction1);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (m.map_includes(vertex1.beams, beam))
                        return;
                    const intersection = Vector2D.ray_seg_intersection(vertex1.position, direction1_vec, beam.vertices[0].position, beam.vertices[1].position);
                    if (intersection === "infinite" || intersection === "none")
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id === -1) {
                    this.selected_elements.hovered = -1;
                    this.render_frame();
                    return;
                }
                this.preview_elements.axes[0].show = false;
                this.selected_elements.hovered = nearest_id;
                this.beams.get(nearest_id).show = false;
                this.beams.get(nearest_id).destroy();
                const intersection = Vector2D.ray_seg_intersection(vertex1.position, direction1_vec, this.beams.get(nearest_id).vertices[0].position, this.beams.get(nearest_id).vertices[1].position);
                if (intersection === "infinite" || intersection === "none")
                    return;
                const vertex2 = this.create_vertex(intersection, { preview: true });
                this.preview_elements.vertices.push(vertex2);
                this.preview_elements.beams.push(this.create_beam([vertex1, vertex2], Math.abs(direction1), { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex2, this.beams.get(nearest_id).vertices[0]], this.beams.get(nearest_id).direction, { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex2, this.beams.get(nearest_id).vertices[1]], this.beams.get(nearest_id).direction, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "add-beam-intersection": {
            "select_beam": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
            "select_beam_2": (e) => {
                this.preview_elements.vertices = [];
                this.preview_elements.beams[this.preview_elements.beams.length - 1]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 2]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 3]?.destroy();
                this.preview_elements.beams[this.preview_elements.beams.length - 4]?.destroy();
                this.preview_elements.beams = [];
                this.beams.get(this.selected_elements.selected[0]).show = true;
                this.beams.get(this.selected_elements.selected[0]).assign_vertices();
                if (this.beams.has(this.selected_elements.hovered)) {
                    this.beams.get(this.selected_elements.hovered).show = true;
                    this.beams.get(this.selected_elements.hovered).assign_vertices();
                }
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                const beam1 = this.beams.get(this.selected_elements.selected[0]);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    if (this.selected_elements.selected.includes(id))
                        return;
                    if (beam1.vertices.some(vertex => m.map_includes(vertex.beams, beam)))
                        return;
                    const intersection = Vector2D.seg_intersection(beam1.vertices[0].position, beam1.vertices[1].position, beam.vertices[0].position, beam.vertices[1].position);
                    if (intersection === "infinite" || intersection === "none")
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id === -1) {
                    this.selected_elements.hovered = -1;
                    this.render_frame();
                    return;
                }
                this.selected_elements.hovered = nearest_id;
                beam1.show = false;
                beam1.destroy();
                this.beams.get(nearest_id).show = false;
                this.beams.get(nearest_id).destroy();
                const intersection = Vector2D.seg_intersection(beam1.vertices[0].position, beam1.vertices[1].position, this.beams.get(nearest_id).vertices[0].position, this.beams.get(nearest_id).vertices[1].position);
                if (intersection === "infinite" || intersection === "none")
                    return;
                const vertex = this.create_vertex(intersection, { preview: true });
                this.preview_elements.vertices.push(vertex);
                this.preview_elements.beams.push(this.create_beam([vertex, this.beams.get(nearest_id).vertices[0]], this.beams.get(nearest_id).direction, { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex, this.beams.get(nearest_id).vertices[1]], this.beams.get(nearest_id).direction, { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex, beam1.vertices[0]], beam1.direction, { preview: true }));
                this.preview_elements.beams.push(this.create_beam([vertex, beam1.vertices[1]], beam1.direction, { preview: true }));
                this.canvas.style.cursor = "pointer";
                this.render_frame();
            },
        },
        "delete-vertex": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
        },
        "dissolve-vertex": {
            "select_vertex": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.vertices.forEach((vertex, id) => {
                    const dist = vertex.position.sub(canvas_point).len();
                    if (dist > this.settings.hover_dist.vertex)
                        return;
                    if (dist > nearest_dist)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
        },
        "delete-beam": {
            "select_beam": (e) => {
                const canvas_point = this.mouse_to_canvas(e.clientX, e.clientY);
                let nearest_id = -1;
                let nearest_dist = Infinity;
                this.beams.forEach((beam, id) => {
                    const dist = Vector2D.point_to_seg_dist(canvas_point, beam.vertices[0].position, beam.vertices[1].position);
                    if (dist > this.settings.hover_dist.beam)
                        return;
                    if (dist > nearest_dist)
                        return;
                    nearest_id = id;
                    nearest_dist = dist;
                });
                if (nearest_id !== -1) {
                    this.selected_elements.hovered = nearest_id;
                    this.canvas.style.cursor = "pointer";
                }
                else {
                    this.selected_elements.hovered = -1;
                }
                this.render_frame();
            },
        },
    };
    render_frame() {
        switch (this.name) {
            case "main":
                this.highlight_selected_elements();
                this.clear();
                this.ctx.lineJoin = "round";
                this.ctx.lineCap = "round";
                this.ctx.lineWidth = 2 / this.size;
                this.render_order.forEach(key => {
                    const element = this.beams.get(key) || this.vertices.get(key);
                    element?.fill();
                });
                this.draw_tools();
                break;
            case "init_vertex":
                this.clear();
                this.display_init_vertex(this.selected_elements.selected[0]);
                break;
            case "init_penrose":
                this.clear();
                this.display_init_penrose();
                break;
        }
        // this.display_sierpinski(8);
        // this.display_all_possibilities();
        // this.display_penrose_triangle();
        // this.display_impossible_cube();
    }
    handle_tool_use(e) {
        super.handle_tool_use(e);
        switch (this.tool_status.tool) {
            case "select":
                if (e.which !== 1)
                    return;
                if (this.selected_elements.hovered === -1)
                    return;
                this.selected_elements.selected = [this.selected_elements.hovered];
                this.selected_elements.hovered = -1;
                reload_element_settings(this, this.selected_elements.selected[0]);
                break;
            case "add-vertex-click":
                if (e.which !== 1)
                    return;
                if (this.preview_elements.vertices.length !== 1)
                    return;
                this.register_element(this.preview_elements.vertices[0]);
                this.preview_elements.vertices = [];
                break;
            case "add-vertex-beam":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_beam":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.beams.get(this.selected_elements.selected[0]).show = false;
                        this.beams.get(this.selected_elements.selected[0]).destroy();
                        this.tool_status.status = "add_vertex";
                        break;
                    case "add_vertex":
                        if (this.preview_elements.vertices.length !== 1)
                            return;
                        this.remove_element(this.beams.get(this.selected_elements.selected[0]));
                        this.register_element(this.preview_elements.beams[0]);
                        this.register_element(this.preview_elements.beams[1]);
                        this.register_element(this.preview_elements.vertices[0]);
                        this.preview_elements = { vertices: [], beams: [], axes: [] };
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_beam";
                        break;
                }
                break;
            case "extrude-vertex-vertex":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_vertex":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "add_vertex";
                        break;
                    case "add_vertex":
                        if (this.preview_elements.beams.length !== 1)
                            return;
                        this.register_element(this.preview_elements.beams[0]);
                        this.register_element(this.preview_elements.vertices[0]);
                        this.preview_elements = { vertices: [], beams: [], axes: [] };
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_vertex";
                        break;
                }
                break;
            case "extrude-vertex-length":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_vertex":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_axis";
                        break;
                    case "select_axis":
                        if (this.preview_elements.axes.length !== 1)
                            return;
                        this.preview_elements.axes[this.preview_elements.axes.length - 1].preview = false;
                        this.tool_status.status = "enter_length";
                        $("#tool-box").removeClass("invisible");
                        $("#tool-box > .tool-box-content").addClass("invisible");
                        $("#tool-box-extrude-vertex-length").removeClass("invisible");
                        $("#tool-box-extrude-vertex-length > .tool-box-content-grid > input[data-setting='length']").trigger("input");
                        requestAnimationFrame(() => $("#tool-box-extrude-vertex-length > .tool-box-content-grid > input[data-setting='axis']").trigger("focus"));
                        break;
                }
                break;
            case "connect-vertices":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_vertex":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_vertex_2";
                        break;
                    case "select_vertex_2":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.register_element(this.preview_elements.beams[0]);
                        this.preview_elements.beams = [];
                        this.selected_elements.hovered = -1;
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_vertex";
                        break;
                }
                break;
            case "connect-vertex-along-axes":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_vertex":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_axis";
                        break;
                    case "select_axis":
                        if (this.preview_elements.axes.length !== 1)
                            return;
                        this.preview_elements.axes[this.preview_elements.axes.length - 1].preview = false;
                        this.tool_status.status = "select_vertex_2";
                        break;
                    case "select_vertex_2":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_axis_2";
                        break;
                    case "select_axis_2":
                        if (this.preview_elements.vertices.length !== 1)
                            return;
                        this.register_element(this.preview_elements.beams[0]);
                        this.register_element(this.preview_elements.beams[1]);
                        this.register_element(this.preview_elements.vertices[0]);
                        this.preview_elements = { vertices: [], beams: [], axes: [] };
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_vertex";
                        break;
                }
                break;
            case "connect-vertex-beam":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_vertex":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_axis";
                        break;
                    case "select_axis":
                        if (this.preview_elements.axes.length !== 1)
                            return;
                        this.preview_elements.axes[this.preview_elements.axes.length - 1].preview = false;
                        this.tool_status.status = "select_beam";
                        break;
                    case "select_beam":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.remove_element(this.beams.get(this.selected_elements.hovered));
                        this.register_element(this.preview_elements.beams[0]);
                        this.register_element(this.preview_elements.beams[1]);
                        this.register_element(this.preview_elements.beams[2]);
                        this.register_element(this.preview_elements.vertices[0]);
                        this.preview_elements = { vertices: [], beams: [], axes: [] };
                        this.selected_elements.hovered = -1;
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_vertex";
                        break;
                }
                break;
            case "add-beam-intersection":
                if (e.which !== 1)
                    return;
                switch (this.tool_status.status) {
                    case "select_beam":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.selected_elements.selected.push(this.selected_elements.hovered);
                        this.selected_elements.hovered = -1;
                        this.tool_status.status = "select_beam_2";
                        break;
                    case "select_beam_2":
                        if (this.selected_elements.hovered === -1)
                            return;
                        this.remove_element(this.beams.get(this.selected_elements.selected[0]));
                        this.remove_element(this.beams.get(this.selected_elements.hovered));
                        this.register_element(this.preview_elements.beams[0]);
                        this.register_element(this.preview_elements.beams[1]);
                        this.register_element(this.preview_elements.beams[2]);
                        this.register_element(this.preview_elements.beams[3]);
                        this.register_element(this.preview_elements.vertices[0]);
                        this.preview_elements = { vertices: [], beams: [], axes: [] };
                        this.selected_elements.hovered = -1;
                        this.selected_elements.selected = [];
                        this.tool_status.status = "select_beam";
                        break;
                }
                break;
            case "delete-vertex":
                if (e.which !== 1)
                    return;
                if (this.selected_elements.hovered === -1)
                    return;
                this.vertices.get(this.selected_elements.hovered).beams.forEach(beam => {
                    this.remove_element(this.beams.get(beam.id));
                });
                this.remove_element(this.vertices.get(this.selected_elements.hovered));
                this.selected_elements.hovered = -1;
                break;
            case "dissolve-vertex":
                if (e.which !== 1)
                    return;
                if (this.selected_elements.hovered === -1)
                    return;
                this.vertices.get(this.selected_elements.hovered).beams.forEach((beam, dir) => {
                    if (!this.beams.has(beam.id))
                        return;
                    this.remove_element(this.beams.get(beam.id));
                    const same_axis_beam = this.vertices.get(this.selected_elements.hovered).beams.get(-dir);
                    if (same_axis_beam) {
                        this.remove_element(this.beams.get(same_axis_beam.id));
                        const hovered_vertex = this.vertices.get(this.selected_elements.hovered);
                        const vertex1 = beam.vertices[0] === hovered_vertex ? beam.vertices[1] : beam.vertices[0];
                        const vertex2 = same_axis_beam.vertices[0] === hovered_vertex ? same_axis_beam.vertices[1] : same_axis_beam.vertices[0];
                        this.register_element(this.create_beam([vertex1, vertex2], Math.abs(Number(dir))));
                    }
                });
                this.remove_element(this.vertices.get(this.selected_elements.hovered));
                this.selected_elements.hovered = -1;
                break;
            case "delete-beam":
                if (e.which !== 1)
                    return;
                if (this.selected_elements.hovered === -1)
                    return;
                this.remove_element(this.beams.get(this.selected_elements.hovered));
                this.selected_elements.hovered = -1;
                break;
        }
        this.render_frame();
        this.handle_mousemove(e);
    }
    // Add element to this.vertices or this.beams
    register_element(element) {
        element.preview = false;
        element.id = this.next_id;
        this.render_order.push(element.id);
        if (element instanceof Vertex) {
            element.name = `Vertex ${this.next_name.vertex++}`;
            this.vertices.set(element.id, element);
        }
        else if (element instanceof Beam) {
            element.name = `Beam ${this.next_name.beam++}`;
            this.beams.set(element.id, element);
        }
        const order = $("<div>").text(this.render_order.indexOf(element.id) + 1);
        const button = $("<button>").data("id", element.id).text(element.name);
        switch (this.tool_status.tool) {
            case "move":
            case "select":
                button.removeClass("default-cursor");
                break;
            default:
                button.addClass("default-cursor");
                break;
        }
        $("#element-list").append($("<li>").addClass("element-list-item").append(order).append(button));
        this.next_id++;
        this.update_element_order();
    }
    remove_element(element) {
        this.render_order.splice(this.render_order.indexOf(element.id), 1);
        if (element instanceof Vertex) {
            this.vertices.delete(element.id);
        }
        else if (element instanceof Beam) {
            element.destroy();
            this.beams.delete(element.id);
        }
        $('.element-list-item > button').filter(function () {
            return $(this).data('id') === element.id;
        }).parent().remove();
        this.update_element_order();
    }
    update_element_order(according_to_html_order = false) {
        if (according_to_html_order) {
            this.render_order = [];
            $(".element-list-item").not(".sortable-ghost").each((_, button) => {
                const id = $(button).children("button").data("id");
                this.render_order.push(id);
            });
        }
        $(".element-list-item").not(".sortable-ghost").each((_, button) => {
            const id = $(button).children("button").data("id");
            $(button).children("div").text(this.render_order.indexOf(id) + 1);
        });
    }
    highlight_selected_elements() {
        $(".element-list-item > button").each((_, button) => {
            const id = $(button).data("id");
            button.classList.remove("hovered", "selected");
            if (id === this.selected_elements.hovered) {
                $(button).addClass("hovered");
            }
            else if (this.selected_elements.selected.includes(id)) {
                $(button).addClass("selected");
            }
        });
    }
    display_all_possibilities() {
        let centers_vertices = [];
        for (let i = 0; i < 8; i++) {
            for (let j = 0; j < 8; j++) {
                centers_vertices.push(this.create_vertex(Vector2D.add(new Vector2D(0, 1).scale(i * 500), new Vector2D(1, 0).scale(j * 500))));
            }
        }
        const toggle_beams = Array.from({ length: 2 ** 6 - 1 }, (_, i) => i + 1)
            .map(x => x.toString(2).padStart(6, '0'))
            .sort((a, b) => {
            const countA = a.split('').filter(n => n === '1').length;
            const countB = b.split('').filter(n => n === '1').length;
            return countA - countB || (a.localeCompare(b));
        }).map(x => x.split('').map((n, i) => n === '1' ? 6 - i : 0).filter(n => n !== 0));
        let vertices = [];
        let beams = [];
        for (let i = 0; i < 63; i++) {
            toggle_beams[i].forEach(beam => {
                const v = this.create_vertex(centers_vertices[i].position.add(this.axes[(beam - 1) % 3].scale(beam > 3 ? -10 : 10)));
                const b = this.create_beam(beam < 4 ? [v, centers_vertices[i]] : [centers_vertices[i], v], (beam - 1) % 3 + 1);
                beams.push(b);
                vertices.push(v);
            });
        }
        this.ctx.lineJoin = "round";
        this.ctx.lineCap = "round";
        this.ctx.lineWidth = 2 / this.size;
        centers_vertices.forEach(vertex => vertex.fill());
        beams.forEach(beam => beam.fill());
        vertices.forEach(vertex => vertex.fill());
        // centers_vertices.forEach(vertex => vertex.draw_outline());
        // beams.forEach(beam => beam.draw_outline());
        // vertices.forEach(vertex => vertex.draw_outline());
    }
    display_penrose_triangle() {
        let vertices = [];
        let beams = [];
        vertices.push(this.create_vertex(new Vector2D(-300, 0)));
        vertices.push(this.create_vertex(vertices[0].position.add(this.axes[0].scale(5))));
        vertices.push(this.create_vertex(vertices[0].position.add(this.axes[1].scale(-5))));
        beams.push(this.create_beam([vertices[1], vertices[0]], 1));
        beams.push(this.create_beam([vertices[0], vertices[2]], 2));
        beams.push(this.create_beam([vertices[2], vertices[1]], 3));
        this.ctx.lineCap = "round";
        this.ctx.lineJoin = "round";
        this.ctx.lineWidth = 2 / this.size;
        beams.forEach(beam => beam.fill());
        vertices.forEach(vertex => vertex.fill());
        // beams.forEach(beam => beam.draw_outline());
        // vertices.forEach(vertex => vertex.draw_outline());
    }
    display_impossible_cube() {
        let vertices = [];
        let beams = [];
        vertices.push(this.create_vertex(new Vector2D(0, 0)));
        vertices.push(this.create_vertex(vertices[0].position.add(this.axes[0].scale(10))));
        vertices.push(this.create_vertex(vertices[0].position.add(this.axes[1].scale(10))));
        vertices.push(this.create_vertex(vertices[0].position.add(this.axes[2].scale(10))));
        vertices.push(this.create_vertex(vertices[1].position.add(this.axes[1].scale(10))));
        vertices.push(this.create_vertex(vertices[2].position.add(this.axes[2].scale(10))));
        vertices.push(this.create_vertex(vertices[3].position.add(this.axes[0].scale(10))));
        vertices.push(this.create_vertex(vertices[4].position.add(this.axes[2].scale(10))));
        beams.push(this.create_beam([vertices[4], vertices[1]], 2));
        beams.push(this.create_beam([vertices[6], vertices[1]], 3));
        beams.push(this.create_beam([vertices[5], vertices[2]], 3));
        beams.push(this.create_beam([vertices[4], vertices[2]], 1));
        beams.push(this.create_beam([vertices[6], vertices[3]], 1));
        beams.push(this.create_beam([vertices[5], vertices[3]], 2));
        beams.push(this.create_beam([vertices[7], vertices[4]], 3));
        beams.push(this.create_beam([vertices[7], vertices[5]], 1));
        beams.push(this.create_beam([vertices[7], vertices[6]], 2));
        beams.push(this.create_beam([vertices[1], vertices[0]], 1));
        beams.push(this.create_beam([vertices[2], vertices[0]], 2));
        beams.push(this.create_beam([vertices[3], vertices[0]], 3));
        this.ctx.lineJoin = "round";
        this.ctx.lineCap = "round";
        this.ctx.lineWidth = 2 / this.size;
        beams.forEach(beam => beam.fill());
        vertices.forEach(vertex => vertex.fill());
        // beams.forEach(beam => beam.draw_outline());
        // vertices.forEach(vertex => vertex.draw_outline());
    }
    display_sierpinski(level) {
        // Credit to NutronStar45 for the algorithm
        let vertices = [this.create_vertex(new Vector2D(0, 0))];
        let vertexCount = 1;
        let beams = [];
        /**
         * Generates a subtriangle.
         * @param {number} sublevel Positive integer indicating the level of the triangle.
         * @param {number} bottomLeft Index of the vertex at the bottom left.
         * @param {number | null} bottomRight Index of the vertex at the bottom right, or `null` if not yet generated.
         * @returns {[number, number]} Array containing the indices of the vertices at the bottom right and top.
         */
        let subtriangle = (sublevel, bottomLeft, bottomRight) => {
            if (sublevel === 1) {
                // Generate vertices
                if (bottomRight === null) {
                    bottomRight = vertexCount++;
                    vertices.push(this.create_vertex(vertices[bottomLeft].position.add(this.axes[0].scale(10))));
                }
                let top = vertexCount++;
                vertices.push(this.create_vertex(vertices[bottomLeft].position.add(this.axes[1].scale(-10))));
                // Generate beams
                beams.push(this.create_beam([vertices[bottomLeft], vertices[bottomRight]], 1));
                beams.push(this.create_beam([vertices[bottomLeft], vertices[top]], 2));
                beams.push(this.create_beam([vertices[bottomRight], vertices[top]], 3));
                return [bottomRight, top];
            }
            else {
                // Bottom left subtriangle
                let [bottom, left] = subtriangle(sublevel - 1, bottomLeft, null);
                // Bottom right subtriangle
                let [bottomRightTemp, right] = subtriangle(sublevel - 1, bottom, bottomRight);
                if (bottomRight === null)
                    bottomRight = bottomRightTemp;
                // Top subtriangle
                let top = subtriangle(sublevel - 1, left, right)[1];
                return [bottomRight, top];
            }
        };
        subtriangle(level, 0, null);
        this.ctx.lineJoin = "round";
        this.ctx.lineCap = "round";
        this.ctx.lineWidth = 2 / this.size;
        beams.forEach(beam => beam.fill());
        vertices.forEach(vertex => vertex.fill());
        // beams.forEach(beam => beam.draw_outline());
        // vertices.forEach(vertex => vertex.draw_outline());
    }
    display_init_vertex(selected_axis = -1) {
        const vertex = this.create_vertex(new Vector2D(0, 0));
        const vec_to_center = this.axes[0].add(this.axes[1]).add(this.axes[2]).scale(0.5);
        const length = this.axes.reduce((max, axis) => Math.max(max, axis.sub(vec_to_center).len()), 0);
        let tips = [];
        tips.push(vertex.position);
        this.axes.forEach((axis, index) => {
            const unit_axis = axis.unit();
            let position = vertex.position.sub(vec_to_center);
            position = position.add(unit_axis.scale(length * 1.5));
            position = position.add(unit_axis.scale(axis.len()));
            tips.push(position);
        });
        this.axes.forEach((axis, index) => {
            const other_axes = this.axes.filter((_, i) => i !== index);
            let position = vertex.position.sub(other_axes[0]).sub(other_axes[1]);
            tips.push(position);
        });
        const bounding_box = Vector2D.get_bounding_box(tips);
        if (bounding_box === null)
            return;
        this.set_bounding_box(bounding_box, 0.1);
        const settings = this.settings;
        const ctx = this.ctx;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.lineWidth = 2 / this.size;
        vertex.fill();
        ctx.lineWidth = settings.axis_width / this.size;
        this.axes.forEach((axis, index) => {
            ctx.strokeStyle = settings.axis_style;
            if (selected_axis === index + 1)
                ctx.strokeStyle = settings.selected_style;
            const unit_axis = axis.unit();
            let position = vertex.position.sub(vec_to_center);
            position = position.add(unit_axis.scale(length * 1.5));
            ctx.beginPath();
            ctx.moveTo(...position.to_array());
            position = position.add(unit_axis.scale(axis.len()));
            ctx.lineTo(...position.to_array());
            ctx.lineTo(...position.add(unit_axis.scale(length / 3).rotate(150)).to_array());
            ctx.lineTo(...position.to_array());
            ctx.lineTo(...position.add(unit_axis.scale(length / 3).rotate(-150)).to_array());
            ctx.stroke();
        });
    }
    display_init_penrose() {
        const positions = [];
        positions.push(new Vector2D(0, 0));
        positions.push(positions[0].add(this.axes[0]));
        const position3 = Vector2D.line_intersection(positions[0], this.axes[1], positions[1], this.axes[2]);
        if (position3 === "infinite" || position3 === "none")
            return;
        positions.push(position3);
        const lines = [positions[1].sub(positions[0]).len(), positions[2].sub(positions[0]).len(), positions[2].sub(positions[1]).len()];
        const i = lines.indexOf(Math.min(...lines));
        const vertex1 = this.create_vertex(new Vector2D(0, 0));
        const longest_axis = this.axes.reduce((max, axis) => axis.len() > max.len() ? axis : max, new Vector2D(0, 0));
        const vertex2 = this.create_vertex(vertex1.position.add(this.axes[i].unit().scale(longest_axis.len() * 5)));
        const intersection = Vector2D.line_intersection(vertex1.position, this.axes[(i + 1) % 3], vertex2.position, this.axes[(i + 2) % 3]);
        if (intersection === "infinite" || intersection === "none")
            return;
        const vertex3 = this.create_vertex(intersection);
        const beam1 = this.create_beam([vertex1, vertex2], i + 1);
        const beam2 = this.create_beam([vertex1, vertex3], (i + 1) % 3 + 1);
        const beam3 = this.create_beam([vertex2, vertex3], (i + 2) % 3 + 1);
        const bounding_box = Vector2D.get_bounding_box([vertex1.position, vertex2.position, vertex3.position]);
        if (bounding_box === null)
            return;
        this.set_bounding_box(bounding_box, 0.4);
        const ctx = this.ctx;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.lineWidth = 2 / this.size;
        vertex1.fill();
        vertex2.fill();
        vertex3.fill();
        beam1.fill();
        beam2.fill();
        beam3.fill();
    }
    draw_tools() {
        this.beams.forEach((beam, id) => {
            if (id === this.selected_elements.hovered) {
                beam.draw_hovered();
            }
            else if (this.selected_elements.selected.includes(id)) {
                beam.draw_selected();
            }
        });
        this.vertices.forEach((vertex, id) => {
            if (id === this.selected_elements.hovered) {
                vertex.draw_hovered();
            }
            else if (this.selected_elements.selected.includes(id)) {
                vertex.draw_selected();
            }
        });
        this.preview_elements.axes.forEach(axis => {
            axis.draw();
        });
        this.preview_elements.beams.forEach(beam => {
            beam.fill();
        });
        this.preview_elements.vertices.forEach(vertex => {
            vertex.fill();
        });
    }
    export_svg(transparent_background = false, add_outline = false, margin = 0) {
        const bounding_box = Vector2D.get_bounding_box(Array.from(this.vertices.values()).map(vertex => vertex.position));
        if (bounding_box === null)
            return "";
        const axis_length_order = this.axes.map(axis => axis.len()).sort((a, b) => b - a);
        const longest_axis_length_vector = new Vector2D(axis_length_order[0], axis_length_order[0]);
        bounding_box.min = bounding_box.min.sub(longest_axis_length_vector);
        bounding_box.max = bounding_box.max.add(longest_axis_length_vector);
        const box = Vector2D.scale_bounding_box(bounding_box, new Vector2D(1 + margin, 1 + margin));
        const width = box.max.x - box.min.x;
        const height = box.max.y - box.min.y;
        const max_side = 800;
        const output_scale = Math.min(1, max_side / Math.max(width, height));
        const output_width = width * output_scale;
        const output_height = height * output_scale;
        const vertex_face_widths = this.axes.flatMap((axis, index) => this.axes.slice(index + 1).map(other_axis => {
            const longest_side = Math.max(axis.len(), other_axis.len());
            const parallelogram_area = Math.abs(axis.x * other_axis.y - axis.y * other_axis.x);
            return longest_side > 0 ? parallelogram_area / longest_side : 0;
        }));
        const smallest_vertex_face_width = Math.min(...vertex_face_widths);
        // The outline width is set to 10% of the smallest vertex face width, but not exceeding the seal_cracks_line_width setting.
        const outline_width = add_outline
            ? Math.min(this.settings.seal_cracks_line_width / output_scale, smallest_vertex_face_width * 0.1)
            : 0;
        let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.min.x} ${box.min.y} ${box.max.x - box.min.x} ${box.max.y - box.min.y}" width="${output_width}" height="${output_height}" data-name="Impossible Structure Builder">\n`;
        svg += `<g transform="scale(1,-1) translate(0,${-box.max.y - box.min.y})" data-name="Vertical Flip">\n`;
        if (!transparent_background) {
            svg += `<rect x="${box.min.x}" y="${box.min.y}" width="${box.max.x - box.min.x}" height="${box.max.y - box.min.y}" fill="${$("#main-canvas > canvas").css("background-color")}" data-name="Background" />\n`;
        }
        svg += "\n";
        this.render_order.forEach(key => {
            const element = this.beams.get(key) || this.vertices.get(key);
            svg += element?.generate_svg(outline_width);
            svg += "\n\n";
        });
        svg += "</g>\n</svg>";
        return svg;
    }
    generate_axis_map(unit = false) {
        return new Map([
            [1, unit ? this.axes[0].unit() : this.axes[0]],
            [2, unit ? this.axes[1].unit() : this.axes[1]],
            [3, unit ? this.axes[2].unit() : this.axes[2]],
            [-1, unit ? this.axes[0].unit().scale(-1) : this.axes[0].scale(-1)],
            [-2, unit ? this.axes[1].unit().scale(-1) : this.axes[1].scale(-1)],
            [-3, unit ? this.axes[2].unit().scale(-1) : this.axes[2].scale(-1)],
        ]);
    }
    create_vertex(position, { id = -1, preview = false, show = true, name = "" } = {}) {
        return new Vertex(this, position, { id, preview, show, name });
    }
    create_beam(vertices, direction, { id = -1, preview = false, show = true, name = "" } = {}) {
        return new Beam(this, vertices, direction, { id, preview, show, name });
    }
    create_axis(vertex, direction, { preview = false, show = true } = {}) {
        return new Axis(this, vertex, direction, { preview, show });
    }
}
export class Vertex {
    c;
    position;
    id;
    beams;
    edges;
    preview;
    show;
    name;
    constructor(canvas_control, position, { id = -1, preview = false, show = true, name = "" } = {}) {
        this.c = canvas_control;
        this.position = position;
        this.id = id;
        this.beams = new Map();
        this.edges = new Set();
        this.preview = preview;
        this.show = show;
        this.name = name;
    }
    draw_outline() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        const add_edges_1 = () => {
            this.beams.forEach((_, main_beam) => {
                const main_axis = Math.abs(main_beam);
                const other_axes = [1, 2, 3].filter(axis => axis !== Math.abs(main_beam));
                if (main_beam > 0) {
                    this.edges.add(`${main_axis}`);
                    this.edges.add(`${other_axes[0]},${main_axis}`);
                    this.edges.add(`${main_axis},${other_axes[0]}`);
                    this.edges.add(`${other_axes[1]},${main_axis}`);
                    this.edges.add(`${main_axis},${other_axes[1]}`);
                }
                else {
                    this.edges.add(`${main_axis}`);
                    this.edges.add(`${other_axes[0]}`);
                    this.edges.add(`${other_axes[1]}`);
                    this.edges.add(`${other_axes[0]},${other_axes[1]}`);
                    this.edges.add(`${other_axes[1]},${other_axes[0]}`);
                    this.edges.add(`${other_axes[0]},${main_axis}`);
                    this.edges.add(`${other_axes[1]},${main_axis}`);
                    this.edges.add(`${main_axis},${other_axes[0]},${main_axis}`);
                    this.edges.add(`${main_axis},${other_axes[1]},${main_axis}`);
                }
            });
        };
        const remove_edges = () => {
            this.beams.forEach((_, main_beam) => {
                const main_axis = Math.abs(main_beam);
                const other_axes = [1, 2, 3].filter(axis => axis !== main_axis);
                if (main_beam > 0) {
                    this.beams.forEach((_, secondary_beam) => {
                        if (secondary_beam !== main_beam) {
                            const secondary_axis = Math.abs(secondary_beam);
                            const other_axis = [1, 2, 3].filter(axis => axis !== main_axis && axis !== secondary_axis)[0];
                            if (secondary_beam === -main_beam) {
                                this.edges.delete(`${main_axis},${other_axes[0]}`);
                                this.edges.delete(`${main_axis},${other_axes[1]}`);
                            }
                            else if (secondary_beam > 0) {
                                this.edges.delete(`${main_axis}`);
                                this.edges.delete(`${main_axis},${other_axis}`);
                                this.edges.delete(`${other_axis},${main_axis}`);
                            }
                            else if (secondary_beam < 0) {
                                this.edges.delete(`${secondary_axis},${main_axis}`);
                            }
                        }
                    });
                }
                else {
                    this.beams.forEach((_, secondary_beam) => {
                        if (secondary_beam !== main_beam) {
                            const secondary_axis = Math.abs(secondary_beam);
                            const other_axis = [1, 2, 3].filter(axis => axis !== main_axis && axis !== secondary_axis)[0];
                            if (secondary_beam === -main_beam) {
                                this.edges.delete(`${other_axes[0]}`);
                                this.edges.delete(`${other_axes[1]}`);
                                this.edges.delete(`${other_axes[0]},${other_axes[1]}`);
                                this.edges.delete(`${other_axes[1]},${other_axes[0]}`);
                            }
                            else if (secondary_beam > 0) {
                                this.edges.delete(`${main_axis}`);
                                this.edges.delete(`${other_axis}`);
                                this.edges.delete(`${other_axis},${main_axis}`);
                                this.edges.delete(`${main_axis},${other_axis},${main_axis}`);
                            }
                            else if (secondary_beam < 0) {
                                this.edges.delete(`${secondary_axis},${other_axis}`);
                                this.edges.delete(`${secondary_axis},${main_axis}`);
                            }
                        }
                    });
                }
            });
        };
        const add_edges_2 = () => {
            this.beams.forEach((_, main_beam) => {
                const main_axis = Math.abs(main_beam);
                if (main_beam > 0) {
                    this.beams.forEach((_, secondary_beam) => {
                        if (secondary_beam > 0 && secondary_beam !== main_beam) {
                            const secondary_axis = Math.abs(secondary_beam);
                            const other_axis = [1, 2, 3].filter(axis => axis !== main_axis && axis !== secondary_axis)[0];
                            this.edges.add(`${other_axis}`);
                        }
                    });
                }
            });
        };
        add_edges_1();
        // remove_edges();
        add_edges_2();
        ctx.strokeStyle = settings.outline_style;
        ctx.beginPath();
        this.edges.forEach(edgeKey => {
            const edge = edgeKey.split(",").map(Number);
            let position = this.position;
            for (let i = 0; i < edge.length - 1; i++) {
                position = position.sub(c.axes[edge[i] - 1]);
            }
            ctx.moveTo(...position.to_array());
            const line_end = position.sub(c.axes[edge[edge.length - 1] - 1]);
            ctx.lineTo(...line_end.to_array());
        });
        ctx.closePath();
        ctx.stroke();
    }
    fill() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        if (this.preview)
            ctx.globalAlpha = settings.preview_alpha;
        for (let i = 0; i < 3; i++) {
            if (this.beams.has(i + 1))
                continue;
            const other_axes = c.axes.filter((_, j) => j !== i);
            ctx.fillStyle = settings.fill_styles.vertex[i];
            ctx.beginPath();
            let position = this.position;
            ctx.moveTo(...position.to_array());
            position = position.sub(other_axes[0]);
            ctx.lineTo(...position.to_array());
            position = position.sub(other_axes[1]);
            ctx.lineTo(...position.to_array());
            position = position.add(other_axes[0]);
            ctx.lineTo(...position.to_array());
            position = position.add(other_axes[1]);
            ctx.lineTo(...position.to_array());
            ctx.closePath();
            ctx.fill();
            // Draw outline to prevent cracks
            ctx.save();
            ctx.strokeStyle = settings.fill_styles.vertex[i];
            ctx.lineWidth = settings.seal_cracks_line_width / c.size;
            ctx.stroke();
            ctx.restore();
        }
        if (this.preview)
            ctx.globalAlpha = 1;
    }
    draw_hovered() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        ctx.fillStyle = settings.hovered_style;
        ctx.beginPath();
        let position = this.position.sub(c.axes[0]);
        ctx.moveTo(...position.to_array());
        position = position.sub(c.axes[1]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.sub(c.axes[2]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[1]);
        ctx.lineTo(...position.to_array());
        position = position.sub(c.axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[2]);
        ctx.closePath();
        ctx.fill();
    }
    draw_selected() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        ctx.fillStyle = settings.selected_style;
        ctx.beginPath();
        let position = this.position.sub(c.axes[0]);
        ctx.moveTo(...position.to_array());
        position = position.sub(c.axes[1]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.sub(c.axes[2]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[1]);
        ctx.lineTo(...position.to_array());
        position = position.sub(c.axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.add(c.axes[2]);
        ctx.closePath();
        ctx.fill();
    }
    generate_svg(outline_width = 0) {
        const c = this.c;
        const settings = c.settings;
        let svg = `<g data-type="vertex" data-name="${this.name}">\n`;
        for (let i = 0; i < 3; i++) {
            if (this.beams.has(i + 1))
                continue;
            const other_axes = c.axes.filter((_, j) => j !== i);
            let position = this.position;
            svg += `<polygon points="`;
            svg += position.to_svg_point();
            position = position.sub(other_axes[0]);
            svg += position.to_svg_point();
            position = position.sub(other_axes[1]);
            svg += position.to_svg_point();
            position = position.add(other_axes[0]);
            svg += position.to_svg_point();
            const fill = settings.fill_styles.vertex[i];
            const outline = outline_width > 0 ? ` stroke="${fill}" stroke-width="${outline_width}"` : "";
            svg += `" style="fill:${fill};"${outline} />\n`;
        }
        svg += "</g>";
        return svg;
    }
}
export class Beam {
    c;
    vertices;
    direction;
    id;
    preview;
    show;
    name;
    constructor(canvas_control, vertices, direction, { id = -1, preview = false, show = true, name = "" } = {}) {
        this.c = canvas_control;
        this.vertices = vertices;
        this.direction = direction;
        this.id = id;
        this.preview = preview;
        this.show = show;
        this.name = name;
        // Ensure that the vertices are in the correct order based on the direction of the beam
        // If the dot product of the vector from vertex 1 to vertex 0 and the axis of the beam is negative, reverse the order of the vertices
        if (Vector2D.dot(Vector2D.sub(this.vertices[0].position, this.vertices[1].position), this.c.generate_axis_map().get(this.direction)) < 0)
            this.vertices.reverse();
        this.assign_vertices();
    }
    assign_vertices() {
        this.vertices[0].beams.set(-this.direction, this);
        this.vertices[1].beams.set(this.direction, this);
    }
    destroy() {
        if (this.vertices[0].beams.get(-this.direction) === this)
            this.vertices[0].beams.delete(-this.direction);
        if (this.vertices[1].beams.get(this.direction) === this)
            this.vertices[1].beams.delete(this.direction);
    }
    draw_outline() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        const axis_map = c.generate_axis_map();
        const main_axis = axis_map.get(this.direction);
        const other_axes = [1, 2, 3].filter(axis => axis !== this.direction).map(axis => axis_map.get(axis));
        let starts = [];
        starts[0] = this.vertices[0].position;
        starts[0] = starts[0].sub(main_axis);
        starts[1] = starts[0].sub(main_axis);
        starts[2] = starts[1].sub(other_axes[1]);
        starts[1] = starts[1].sub(other_axes[0]);
        let ends = [];
        ends[0] = this.vertices[1].position;
        ends[1] = ends[0].sub(other_axes[0]);
        ends[2] = ends[0].sub(other_axes[1]);
        ctx.strokeStyle = settings.outline_style;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(...starts[i].to_array());
            ctx.lineTo(...ends[i].to_array());
            ctx.closePath();
            ctx.stroke();
        }
    }
    fill() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        if (this.preview)
            ctx.globalAlpha = settings.preview_alpha;
        const axis_map = c.generate_axis_map();
        const main_axis = axis_map.get(this.direction);
        const other_axes_index = [1, 2, 3].filter(axis => axis !== this.direction);
        const other_axes = other_axes_index.map(i => axis_map.get(i));
        for (let i = 0; i < 2; i++) {
            // Draw the part of the other beams of the vertices[1] that is covered by the beam
            // Continue if the other beam does not exist
            if (!this.vertices[1].beams.has(-other_axes_index[i]))
                continue;
            // Continue if the other beam is not shown
            if (!this.vertices[1].beams.get(-other_axes_index[i]).show)
                continue;
            // Continue if the other beam is shorter than the axis of the beam
            if (this.vertices[1].position.sub(this.vertices[1].beams.get(-other_axes_index[i]).vertices[1].position).len() < axis_map.get(other_axes_index[i]).len())
                continue;
            const p1 = this.vertices[1].position.sub(other_axes[i]);
            const p2 = this.vertices[1].beams.get(-other_axes_index[i]).vertices[1].position.sub(other_axes[1 - i]);
            const overlapping_point = Vector2D.line_intersection(p1, main_axis, p2, other_axes[i]);
            ctx.fillStyle = settings.fill_styles.beam[this.direction - 1];
            ctx.save();
            ctx.globalAlpha = this.vertices[1].beams.get(-other_axes_index[i]).preview ? settings.preview_alpha : 1;
            ctx.beginPath();
            ctx.moveTo(...p1.to_array());
            ctx.lineTo(...p1.sub(other_axes[1 - i]).to_array());
            if (Vector2D.dot(overlapping_point.sub(p2), other_axes[i]) > 0) {
                ctx.lineTo(...overlapping_point.to_array());
            }
            else {
                const alt_overlapping_point = Vector2D.line_intersection(p1, main_axis, p2, other_axes[1 - i]);
                ctx.lineTo(...p2.to_array());
                ctx.lineTo(...alt_overlapping_point.to_array());
            }
            ctx.lineTo(...p1.to_array());
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        for (let i = 0; i < 2; i++) {
            // Draw the part of the beam that is not covered by the other beam
            if (this.vertices[0].position.sub(this.vertices[1].position).len() < axis_map.get(this.direction).len())
                continue;
            ctx.fillStyle = settings.fill_styles.beam[other_axes_index[i] - 1];
            ctx.beginPath();
            let position = this.vertices[1].position;
            ctx.moveTo(...position.to_array());
            if (this.vertices[0].beams.has(other_axes_index[i])) {
                // If the beam is covered by the other beam of the vertices[0]
                const p1 = this.vertices[0].position.sub(main_axis);
                const p2 = this.vertices[1].position.sub(other_axes[1 - i]);
                const overlapping_point = Vector2D.line_intersection(p1, other_axes[i], p2, main_axis);
                if (Vector2D.dot(overlapping_point.sub(p2), main_axis) > 0) {
                    ctx.lineTo(...position.sub(other_axes[1 - i]).to_array());
                    ctx.lineTo(...overlapping_point.to_array());
                }
                else {
                    // If the overlapping point is inside the vertices[1]
                    const alt_overlapping_point = Vector2D.line_intersection(p1, other_axes[i], p2, other_axes[1 - i]);
                    ctx.lineTo(...alt_overlapping_point.to_array());
                }
            }
            else {
                ctx.lineTo(...position.sub(other_axes[1 - i]).to_array());
                ctx.lineTo(...this.vertices[0].position.sub(main_axis).sub(other_axes[1 - i]).to_array());
            }
            ctx.lineTo(...this.vertices[0].position.sub(main_axis).to_array());
            ctx.lineTo(...this.vertices[1].position.to_array());
            ctx.closePath();
            ctx.fill();
            // Draw outline to prevent cracks
            ctx.save();
            ctx.strokeStyle = settings.fill_styles.beam[other_axes_index[i] - 1];
            ctx.lineWidth = settings.seal_cracks_line_width / c.size;
            ctx.stroke();
            ctx.restore();
        }
        if (this.preview)
            ctx.globalAlpha = 1;
    }
    draw_hovered() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        ctx.fillStyle = settings.hovered_style;
        const main_axis = c.axes[this.direction - 1];
        const other_axes = c.axes.filter((_, i) => i !== this.direction - 1);
        ctx.beginPath();
        let position = this.vertices[0].position.sub(main_axis).sub(other_axes[1]);
        ctx.moveTo(...position.to_array());
        position = position.sub(other_axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.add(other_axes[1]);
        ctx.lineTo(...position.to_array());
        ctx.lineTo(...this.vertices[1].position.sub(other_axes[0]).to_array());
        ctx.lineTo(...this.vertices[1].position.to_array());
        ctx.lineTo(...this.vertices[1].position.sub(other_axes[1]).to_array());
        ctx.closePath();
        ctx.fill();
    }
    draw_selected() {
        if (!this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        ctx.fillStyle = settings.selected_style;
        const main_axis = c.axes[this.direction - 1];
        const other_axes = c.axes.filter((_, i) => i !== this.direction - 1);
        ctx.beginPath();
        let position = this.vertices[0].position.sub(main_axis).sub(other_axes[1]);
        ctx.moveTo(...position.to_array());
        position = position.sub(other_axes[0]);
        ctx.lineTo(...position.to_array());
        position = position.add(other_axes[1]);
        ctx.lineTo(...position.to_array());
        ctx.lineTo(...this.vertices[1].position.sub(other_axes[0]).to_array());
        ctx.lineTo(...this.vertices[1].position.to_array());
        ctx.lineTo(...this.vertices[1].position.sub(other_axes[1]).to_array());
        ctx.closePath();
        ctx.fill();
    }
    generate_svg(outline_width = 0) {
        const c = this.c;
        const settings = c.settings;
        const axis_map = c.generate_axis_map();
        const main_axis = axis_map.get(this.direction);
        const other_axes_index = [1, 2, 3].filter(axis => axis !== this.direction);
        const other_axes = other_axes_index.map(i => axis_map.get(i));
        let svg = "";
        for (let i = 0; i < 2; i++) {
            // Draw the part of the other beams of the vertices[1] that is covered by the beam
            // Continue if the other beam does not exist
            if (!this.vertices[1].beams.has(-other_axes_index[i]))
                continue;
            // Continue if the other beam is shorter than the axis of the beam
            if (this.vertices[1].position.sub(this.vertices[1].beams.get(-other_axes_index[i]).vertices[1].position).len() < axis_map.get(other_axes_index[i]).len())
                continue;
            const p1 = this.vertices[1].position.sub(other_axes[i]);
            const p2 = this.vertices[1].beams.get(-other_axes_index[i]).vertices[1].position.sub(other_axes[1 - i]);
            const overlapping_point = Vector2D.line_intersection(p1, main_axis, p2, other_axes[i]);
            svg += `<g data-type="beam" data-name="${this.vertices[1].beams.get(-other_axes_index[i]).name}" data-hidden-by="${this.name}">\n`;
            svg += `<polygon points="`;
            svg += p1.to_svg_point();
            svg += p1.sub(other_axes[1 - i]).to_svg_point();
            if (Vector2D.dot(overlapping_point.sub(p2), other_axes[i]) > 0) {
                svg += overlapping_point.to_svg_point();
            }
            else {
                const alt_overlapping_point = Vector2D.line_intersection(p1, main_axis, p2, other_axes[1 - i]);
                svg += p2.to_svg_point();
                svg += alt_overlapping_point.to_svg_point();
            }
            const fill = settings.fill_styles.beam[this.direction - 1];
            const outline = outline_width > 0 ? ` stroke="${fill}" stroke-width="${outline_width}"` : "";
            svg += `" style="fill:${fill};"${outline} />\n`;
            svg += "</g>\n";
        }
        svg += `<g data-type="beam" data-name="${this.name}">\n`;
        for (let i = 0; i < 2; i++) {
            // Draw the part of the beam that is not covered by the other beam
            if (this.vertices[0].position.sub(this.vertices[1].position).len() < axis_map.get(this.direction).len())
                continue;
            svg += `<polygon points="`;
            let position = this.vertices[1].position;
            svg += position.to_svg_point();
            if (this.vertices[0].beams.has(other_axes_index[i])) {
                // If the beam is covered by the other beam of the vertices[0]
                const p1 = this.vertices[0].position.sub(main_axis);
                const p2 = this.vertices[1].position.sub(other_axes[1 - i]);
                const overlapping_point = Vector2D.line_intersection(p1, other_axes[i], p2, main_axis);
                if (Vector2D.dot(overlapping_point.sub(p2), main_axis) > 0) {
                    svg += position.sub(other_axes[1 - i]).to_svg_point();
                    svg += overlapping_point.to_svg_point();
                }
                else {
                    // If the overlapping point is inside the vertices[1]
                    const alt_overlapping_point = Vector2D.line_intersection(p1, other_axes[i], p2, other_axes[1 - i]);
                    svg += alt_overlapping_point.to_svg_point();
                }
            }
            else {
                svg += position.sub(other_axes[1 - i]).to_svg_point();
                svg += this.vertices[0].position.sub(main_axis).sub(other_axes[1 - i]).to_svg_point();
            }
            svg += this.vertices[0].position.sub(main_axis).to_svg_point();
            const fill = settings.fill_styles.beam[other_axes_index[i] - 1];
            const outline = outline_width > 0 ? ` stroke="${fill}" stroke-width="${outline_width}"` : "";
            svg += `" style="fill:${fill};"${outline} />\n`;
        }
        svg += "</g>";
        return svg;
    }
}
export class Axis {
    c;
    vertex;
    direction;
    preview;
    show;
    constructor(canvas_control, vertex, direction, { preview = false, show = true } = {}) {
        this.c = canvas_control;
        this.vertex = vertex;
        this.direction = direction;
        this.preview = preview;
        this.show = show;
    }
    draw() {
        if (this.direction === 0 || !this.show)
            return;
        const c = this.c;
        const settings = c.settings;
        const ctx = c.ctx;
        const vec_to_center = c.axes[0].add(c.axes[1]).add(c.axes[2]).scale(0.5);
        const length = c.axes.reduce((max, axis) => Math.max(max, axis.sub(vec_to_center).len()), 0);
        let position = this.vertex.position.sub(vec_to_center);
        const unit_axis = c.generate_axis_map(true).get(this.direction);
        position = position.add(unit_axis.scale(length * 2));
        ctx.strokeStyle = settings.axis_style;
        ctx.beginPath();
        ctx.moveTo(...position.to_array());
        position = position.add(unit_axis.scale(length));
        ctx.lineTo(...position.to_array());
        ctx.lineTo(...position.add(unit_axis.scale(length / 3).rotate(150)).to_array());
        ctx.lineTo(...position.to_array());
        ctx.lineTo(...position.add(unit_axis.scale(length / 3).rotate(-150)).to_array());
        ctx.save();
        if (this.preview)
            ctx.globalAlpha = settings.preview_alpha;
        ctx.lineWidth = settings.axis_width / c.size;
        ctx.stroke();
        ctx.restore();
    }
}
