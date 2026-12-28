import $ from "jquery";
import CanvasControl from "./canvas_control.mjs";
import { Element } from "./canvas_control.mjs";
import * as utils from "./utils.mjs";
import { Vector2D } from "../vectors.mjs";

export function download_project(c: CanvasControl) {
    const data = {
        project: "Lenses and Mirrors",
        version: 3,
        general_settings: {
            ray_settings: {
                max_ray_length: c.max_distance,
                solid_length: c.fill_length,
                gap_length: c.sep_length
            }
        },
        elements: {
            optical_elements: [] as Record<string, any>[],
            light_sources: [] as Record<string, any>[],
            next_name: c.next_name
        },
        misc: {
            canvas: {
                origin: c.origin.to_array(),
                scale: c.size
            }
        }
    };

    c.elements.optical_elements.forEach(e => {
        let element: Record<string, any> = {};
        element["name"] = e.name;
        element["type"] = e.type;
        element["position"] = e.position.to_array();
        element["unit_vector"] = e.unit_vector.to_array();
        element["focal_length"] = e.focal_length;
        element["size"] = e.size;
        element["angle"] = e.angle;
        element["density"] = e.density;

        data.elements.optical_elements.push(element);
    });
    c.elements.light_sources.forEach(e => {
        let element: Record<string, any> = {};
        element["name"] = e.name;
        element["type"] = e.type;
        element["position"] = e.position.to_array();
        element["unit_vector"] = e.unit_vector.to_array();
        element["focal_length"] = e.focal_length;
        element["size"] = e.size;
        element["angle"] = e.angle;
        element["density"] = e.density;
        
        data.elements.light_sources.push(element);
    });

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Lenses and Mirrors.json';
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
    } else if (data.project !== "Lenses and Mirrors") {
        console.error("Invalid project file. The file is for a different project:", data.project);
        utils.message("error", "Failed to open project! The file is for a different project: " + data.project);
        c.destroy();
        return null;
    }

    try {
        switch (data.version) {
            case 1:
            case 2:
            case 3: {
                const ray_settings = data.general_settings.ray_settings;
                c.max_distance = ray_settings.max_ray_length;
                c.fill_length = ray_settings.solid_length;
                c.sep_length= ray_settings.gap_length;
                utils.reload_general_settings(c);

                c.size = data.misc.canvas.scale;
                c.origin = data.version === 1
                    ? Vector2D.from_array(data.misc.canvas.origin).scale(1 / c.size)
                    : Vector2D.from_array(data.misc.canvas.origin);

                utils.toggle_element_settings(c, false);
                $("#element-list").text("");

                let id = 0;
                data.elements.optical_elements.forEach((e: any) => {
                    let element = new Element(id, e.name, e.type, Vector2D.from_array(e.position));
                    element.unit_vector = Vector2D.from_array(e.unit_vector);
                    element.focal_length = e.focal_length;
                    element.size = e.size;
                    element.angle = e.angle;
                    element.density = e.density;

                    c.add_element(element);
                    $("#element-list").append($("<li>").addClass("element-list-item").append($("<button>").data("id", id++).text(e.name)));
                });
                data.elements.light_sources.forEach((e: any) => {
                    let element = new Element(id, e.name, e.type, Vector2D.from_array(e.position));
                    element.unit_vector = Vector2D.from_array(e.unit_vector);
                    element.focal_length = e.focal_length;
                    element.size = e.size;
                    element.angle = e.angle;
                    element.density = e.density;

                    c.add_element(element);
                    $("#element-list").append($("<li>").addClass("element-list-item").append($("<button>").data("id", id++).text(e.name)));
                });
                c.next_id = id;
                if (data.elements.next_name) {
                    c.next_name = data.elements.next_name;
                } else {
                    c.next_name = { element: c.next_id };
                }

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
