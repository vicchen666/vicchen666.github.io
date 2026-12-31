import $ from "jquery";
import { Vector2D } from "../vectors.mjs";
import type CanvasControl from "./canvas_control.mjs";
import { Vertex, Beam } from "./canvas_control.mjs";
import sortable from "../sortable.mjs";

export function select_tool(c: CanvasControl, tool: string) {
    c.tool_status.tool = tool;
    c.default_cursor = "default";
    c.preview_elements.beams.forEach(beam => beam.destroy());
    c.preview_elements = { vertices: [], beams: [], axes: [] };
    if (c.vertices.has(c.selected_elements.hovered)) {
        c.vertices.get(c.selected_elements.hovered)!.show = true;
    } else if (c.beams.has(c.selected_elements.hovered)) {
        c.beams.get(c.selected_elements.hovered)!.show = true;
        c.beams.get(c.selected_elements.hovered)!.assign_vertices();
    }
    c.selected_elements.selected.forEach(id => {
        if (c.vertices.has(id)) {
            c.vertices.get(id)!.show = true;
        } else if (c.beams.has(id)) {
            c.beams.get(id)!.show = true;
            c.beams.get(id)!.assign_vertices();
        }
    });
    c.selected_elements = { selected: [], hovered: -1 };
    $("#tool-box").addClass("invisible");
    $(".tool-submenu").addClass("invisible");
    toggle_element_settings(c, false);
    sortable($("#element-list")[0]!, false);

    const buttons = $(".element-list-item > button");
    buttons.addClass("default-cursor");

    switch (c.tool_status.tool) {
        case "move":
            c.default_cursor = "move";
            buttons.removeClass("default-cursor");
            sortable($("#element-list")[0]!, true, { drag_start: element_list_drag_start, drag_over: element_list_drag_over(c) });
            break;
        case "select":
            c.tool_status.status = "select_element";
            buttons.removeClass("default-cursor");
            break;
        case "add-vertex-coordinates":
            const center = c.get_canvas_center().round();

            $("#tool-box").removeClass("invisible");
            $("#tool-box > .tool-box-content").addClass("invisible");
            $("#tool-box-add-vertex-coordinates").removeClass("invisible");
            $("#tool-box-add-vertex-coordinates > .tool-box-content-grid > input[data-setting='x']").val(center.x);
            $("#tool-box-add-vertex-coordinates > .tool-box-content-grid > input[data-setting='y']").val(center.y);
            $("#tool-box-add-vertex-coordinates > .tool-box-content-grid > input[data-setting='x']").trigger("input");
            requestAnimationFrame(() => $("#tool-box-add-vertex-coordinates > .tool-box-content-grid > input[data-setting='axis_1']").trigger("focus"));
            break;
        case "add-vertex-click":
            c.tool_status.status = "add_vertex";
            break;
        case "extrude-vertex-vertex":
        case "extrude-vertex-length":
        case "connect-vertices":
        case "connect-vertex-along-axes":
        case "connect-vertex-beam":
        case "delete-vertex":
        case "dissolve-vertex":
            c.tool_status.status = "select_vertex";
            break;
        case "add-vertex-beam":
        case "add-beam-intersection":
        case "delete-beam":
            c.tool_status.status = "select_beam";
            break;
    }
    c.render_frame();
}

export function element_list_drag_start(e: MouseEvent, li: JQuery<HTMLElement>) {
    li.css("opacity", "1");
    $(".tool-submenu").addClass("invisible");
}

export function element_list_drag_over(c: CanvasControl) {
    return (e: MouseEvent) => {
        c.update_element_order(true);
        c.render_frame();
    };
}

export function reload_element_settings(c: CanvasControl, id: number) {
    let element: Vertex | Beam = c.create_vertex(new Vector2D()), type: "vertex" | "beam"= "vertex";
    if (c.vertices.has(id)) {
        element = c.vertices.get(id)!;
        type = "vertex";
    } else if (c.beams.has(id)) {
        element = c.beams.get(id)!;
        type = "beam";
    }
    const settings = $("#element-settings");
    settings.text("");
    settings.append($("<header>").data("id", id).attr("id", "element-settings-title").text(type.slice(0, 1).toUpperCase() + type.slice(1) + " Parameters"));
    const settings_grid = $("<section>").attr("id", "element-settings-grid").appendTo(settings);
    settings_grid.append($("<div>").text("Name"));
    settings_grid.append($("<input>").attr("type", "text").data("setting", "name").val(element.name));

    if (element instanceof Vertex) {
        settings_grid.append($("<div>").text("X"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.position.x));
        settings_grid.append($("<div>").text("Y"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.position.y));
        settings_grid.append($("<div>").text("Axis 1 Positive"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(1)?.name ?? "None"));
        settings_grid.append($("<div>").text("Axis 2 Positive"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(2)?.name ?? "None"));
        settings_grid.append($("<div>").text("Axis 3 Positive"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(3)?.name ?? "None"));
        settings_grid.append($("<div>").text("Axis 1 Negative"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(-1)?.name ?? "None"));
        settings_grid.append($("<div>").text("Axis 2 Negative"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(-2)?.name ?? "None"));
        settings_grid.append($("<div>").text("Axis 3 Negative"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.beams.get(-3)?.name ?? "None"));
    } else if (type === "beam") {
        settings_grid.append($("<div>").text("Start Vertex"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.vertices[0].name));
        settings_grid.append($("<div>").text("End Vertex"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.vertices[1].name));
        settings_grid.append($("<div>").text("Axis"));
        settings_grid.append($("<input>").prop("readonly", true).val(element.direction));
    }

    settings.append($("<section>").css("display", "flex")
    .append($("<button>").attr({"id": "element-center", "class": "text-button", "title": "Center the element"}).text("Center"))
    .append($("<button>").attr({"id": "element-delete", "class": "text-button", "title": "Delete the element"}).text("Delete")));

    toggle_element_settings(c, true);
}

export function toggle_element_settings(c: CanvasControl, show: boolean) {
    if (show) {
        $("#element-settings").removeClass("invisible");
    } else {
        $("#element-settings").addClass("invisible");
    }
    c.set_canvas(true);
    c.render_frame();
}

export function center_element(c: CanvasControl, id: number) {
    if (c.vertices.has(id)) {
        const element = c.vertices.get(id)!;
        c.center_on(element.position);
        c.render_frame();
    } else if (c.beams.has(id)) {
        const element = c.beams.get(id)!;
        const midpoint = element.vertices[0].position.add(element.vertices[1].position).scale(0.5);
        c.center_on(midpoint);
        c.render_frame();
    }
    c.set_canvas();
    c.render_frame();
}

export function delete_element(c: CanvasControl, id: number) {
    if (c.vertices.has(id)) {
        c.vertices.get(id)!.beams.forEach(beam => {
            c.remove_element(c.beams.get(beam.id)!);
        });
        c.remove_element(c.vertices.get(id)!);
    } else if (c.beams.has(id)) {
        c.remove_element(c.beams.get(id)!);
    }

    c.selected_elements.selected = [];
    toggle_element_settings(c, false);
    c.render_frame();
}

export function reload_general_settings(c: CanvasControl) {
    $("#general-settings input").each(function() {
        switch ($(this).data("setting")) {
            case "background_color":
                $(this).val($("#main-canvas > canvas").css("background-color"));
                break;
            case "vertex_fill_color_1":
                $(this).val(c.settings.fill_styles.vertex[0]);
                break;
            case "vertex_fill_color_2":
                $(this).val(c.settings.fill_styles.vertex[1]);
                break;
            case "vertex_fill_color_3":
                $(this).val(c.settings.fill_styles.vertex[2]);
                break;
            case "beam_fill_color_1":
                $(this).val(c.settings.fill_styles.beam[0]);
                break;
            case "beam_fill_color_2":
                $(this).val(c.settings.fill_styles.beam[1]);
                break;
            case "beam_fill_color_3":
                $(this).val(c.settings.fill_styles.beam[2]);
                break;
            case "hovered_color":
                $(this).val(parse_style_with_alpha(c.settings.hovered_style).color);
                break;
            case "hovered_alpha":
                $(this).val(parse_style_with_alpha(c.settings.hovered_style).alpha);
                break;
            case "selected_color":
                $(this).val(parse_style_with_alpha(c.settings.selected_style).color);
                break;
            case "selected_alpha":
                $(this).val(parse_style_with_alpha(c.settings.selected_style).alpha);
                break;
            case "axis_arrow_color":
                $(this).val(c.settings.axis_style);
                break;
            case "preview_alpha":
                $(this).val(c.settings.preview_alpha);
                break;
        }
    });
}

function normalize_hex_color(value: string): string {
    const hex = String(value).replace("#", "").toLowerCase();
    if (hex.length === 3) {
        return hex.split("").map(char => char + char).join("");
    }
    return hex.slice(0, 6);
}

export function build_style_with_alpha(color: string, alpha: number): string {
    const normalized_color = normalize_hex_color(color);
    const clamped_alpha = Math.max(0, Math.min(1, alpha));
    const alpha_hex = Math.round(clamped_alpha * 255).toString(16).padStart(2, "0");
    return `#${normalized_color}${alpha_hex}`;
}

export function parse_style_with_alpha(style: string): { color: string, alpha: number } {
    const hex = String(style || "").replace("#", "").toLowerCase();
    if (hex.length === 8) {
        return {
            color: `#${hex.slice(0, 6)}`,
            alpha: parseInt(hex.slice(6), 16) / 255,
        };
    }
    return {
        color: `#${normalize_hex_color(hex)}`,
        alpha: 1,
    };
}

type MessageType = "success" | "error" | "warn";
export function message(type: MessageType, text: string) {
    const message = $("<div>");
    $("#message-box").append(message);

    switch (type) {
        case "success":
            message.css("background-color", "var(--success-color)");
            break;
        case "error":
            message.css("background-color", "var(--error-color)");
            break;
        case "warn":
            message.css("background-color", "var(--warn-color)");
            break;
    }

    message.text(text).hide().fadeIn(500).delay(3000).fadeOut(1000, function() {
        $(this).remove();
    });
}
