import $ from "jquery";
import CanvasControl from "./canvas_control.mjs";
import { Vertex, Beam } from "./canvas_control.mjs";
import * as utils from "./utils.mjs";
import { Vector2D } from "../vectors.mjs";

type VertexData = {
    name: string;
    position: [number, number];
};

type BeamData = {
    name: string;
    vertices: [number, number];
    direction: number;
};

export function download_project(c: CanvasControl) {
    const id_map = new Map(
        [...c.render_order]
            .sort((a, b) => a - b)
            .map((id, index) => [id, index])
    );

    const data = {
        project: "Impossible Structure Builder",
        version: 1,
        general_settings: {
            rendering_styles: {
                background_color: $("#main-canvas > canvas").css("background-color"),
                fill_styles: c.settings.fill_styles,
                hovered_style: c.settings.hovered_style,
                selected_style: c.settings.selected_style,
                axis_style: c.settings.axis_style,
                preview_alpha: c.settings.preview_alpha,
            }
        },
        elements: {
            vertices: [] as [number, VertexData][],
            beams: [] as [number, BeamData][],
            render_order: [] as number[],
            next_name: c.next_name,
        },
        canvas: {
            origin: c.origin.to_array(),
            scale: c.size
        },
        misc: {
            axes: c.axes.map(axis => axis.to_array()),
        }
    };

    c.render_order.forEach(id => {
        if (c.vertices.has(id)) {
            const vertex = c.vertices.get(id)!;
            data.elements.vertices.push([
                id_map.get(vertex.id)!,
                {
                    name: vertex.name,
                    position: vertex.position.to_array()
                }
            ]);
        } else if (c.beams.has(id)) {
            const beam = c.beams.get(id)!;
            data.elements.beams.push([
                id_map.get(beam.id)!,
                {
                    name: beam.name,
                    vertices: [id_map.get(beam.vertices[0].id)!, id_map.get(beam.vertices[1].id)!],
                    direction: beam.direction
                }
            ]);
        }
    });
    data.elements.render_order = c.render_order.map(id => id_map.get(id)!);

    const blob = new Blob([JSON.stringify(data, null, 2)]);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Impossible Structure Builder.json';
    a.click();
    a.href = "";
    URL.revokeObjectURL(url);

    utils.message("success", "Project downloaded!");
}

export function open_project() {
    return new Promise<CanvasControl | null>(resolve => {
        const input: HTMLInputElement = document.getElementById("input-open") as HTMLInputElement;
        if (!input) {
            resolve(null);
            return;
        }

        const cleanup = function() {
            input.removeEventListener("change", handle_change);
            input.removeEventListener("cancel", handle_cancel);
            input.value = "";
        };

        const handle_change = function() {
            const file = input.files![0];
            cleanup();

            if (!file) {
                resolve(null);
                return;
            }

            read_project(file).then(resolve);
        };

        const handle_cancel = function() {
            cleanup();
            resolve(null);
        };

        input.addEventListener("change", handle_change);
        input.addEventListener("cancel", handle_cancel);
        input.click();
    });
}

function read_project(file: File) {
    return new Promise<CanvasControl | null>(resolve => {
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target!.result as string);
                const new_c = load_project(data);
                resolve(new_c);
            } catch (err) {
                console.error(err);
                utils.message("error", "Failed to open project! Invalid JSON file.");
                resolve(null);
            }
        };
        reader.onerror = function() {
            utils.message("error", "Failed to read the selected file.");
            resolve(null);
        };
        reader.readAsText(file);
    });
}

function load_project(data: any) {
    let c = new CanvasControl($("#main-canvas > canvas")[0] as HTMLCanvasElement);
    if (!data.project) {
        console.warn("No project name found.");
        utils.message("warn", "No project name found. Possibly caused by outdated file.");
    } else if (data.project !== "Impossible Structure Builder") {
        console.error("Invalid project file. The file is for a different project:", data.project);
        utils.message("error", "Failed to open project! The file is for a different project: " + data.project);
        c.destroy();
        return null;
    }

    try {
        switch (data.version) {
            case 1: {
                const axes = data.misc.axes.map((axis: [number, number]) => Vector2D.from_array(axis));
                c.set_axes(axes);

                const rendering_styles = data.general_settings.rendering_styles;
                $("#main-canvas > canvas").css("background-color", rendering_styles.background_color);
                c.settings.fill_styles = rendering_styles.fill_styles;
                c.settings.hovered_style = rendering_styles.hovered_style;
                c.settings.selected_style = rendering_styles.selected_style;
                c.settings.axis_style = rendering_styles.axis_style;
                c.settings.preview_alpha = rendering_styles.preview_alpha;
                utils.reload_general_settings(c);

                c.origin = Vector2D.from_array(data.canvas.origin);
                c.size = data.canvas.scale;

                utils.toggle_element_settings(c, false);
                $("#element-list").text("");

                c.render_order = data.elements.render_order;
                data.elements.vertices.forEach(([id, vertex_data]: [number, VertexData]) => {
                    const vertex = c.create_vertex(Vector2D.from_array(vertex_data.position), { id, name: vertex_data.name });
                    c.vertices.set(vertex.id, vertex);
                });
                data.elements.beams.forEach(([id, beam_data]: [number, BeamData]) => {
                    const beam = c.create_beam([c.vertices.get(beam_data.vertices[0])!, c.vertices.get(beam_data.vertices[1])!], beam_data.direction, { id, name: beam_data.name });
                    c.beams.set(beam.id, beam);
                });
                c.render_order.forEach(id => {
                    if (c.vertices.has(id)) {
                        register_element(c, c.vertices.get(id)!);
                    } else if (c.beams.has(id)) {
                        register_element(c, c.beams.get(id)!);
                    }
                });
                c.update_element_order();
                c.next_id = Math.max(-1, ...c.render_order) + 1;
                c.next_name = data.elements.next_name;

                utils.message("success", "Project opened successfully!");
                return c;
            }
            default:
                throw new Error("No version data");
        }
    } catch (err) {
        console.error(err);
        utils.message("error", "Failed to open project! Invalid JSON structure.");
        c.destroy();
        return null;
    }
}

function register_element(c: CanvasControl, element: Vertex | Beam) {
    const order = $("<div>").text(c.render_order.indexOf(element.id) + 1);
    const button = $("<button>").data("id", element.id).text(element.name);
    $("#element-list").append($("<li>").addClass("element-list-item").append(order).append(button));
}

export function export_svg(c: CanvasControl, transparent_background=false, add_outline=false, margin=0) {
    const svg = c.export_svg(transparent_background, add_outline, margin);
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Impossible Structure Builder.svg';
    a.click();
    a.href = "";
    URL.revokeObjectURL(url);

    utils.message("success", "Project exported as svg image!");
}
