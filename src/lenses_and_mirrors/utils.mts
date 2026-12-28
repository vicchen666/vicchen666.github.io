import $ from "jquery";
import type CanvasControl from "./canvas_control.mjs";

export function reload_element_settings(c: CanvasControl, id: number) {
    let type: "optical_elements" | "light_sources" = "optical_elements";
    if (c.elements.light_sources.has(id)) {
        type = "light_sources";
    } else if (c.elements.optical_elements.has(id)) {
        type = "optical_elements";
    }

    const optical_elements = ["Convex Lens", "Concave Lens", "Convex Mirror", "Concave Mirror", "Flat Mirror", "Barrier"];
    const light_sources = ["Point Source", "Parallel Source"];
    const settings = $("#element-settings");
    const element = c.elements.get(id)!;
    settings.text("");

    const type_select = $("<select>").attr("id","element-settings-select-type");
    if (type === "optical_elements") {
        settings.append($("<header>").data({"type": type, "id": id}).attr("id", "element-settings-title").text("Optical Element"));
        optical_elements.forEach(e => {
            type_select.append($("<option>").attr("value", e.toLowerCase().replaceAll(" ", "_")).text(e));
        });
    } else {
        settings.append($("<header>").data({"type": type, "id": id}).attr("id", "element-settings-title").text("Light Source"));
        light_sources.forEach(e => {
            type_select.append($("<option>").attr("value", e.toLowerCase().replaceAll(" ", "_")).text(e));
        });
    }

    settings.append(type_select);
    switch (element.type) {
        case "lens":
            type_select.val(element.focal_length > 0 ? "convex_lens" : "concave_lens");
            break;
        case "mirror":
            type_select.val(element.focal_length > 0 ? "concave_mirror" : "convex_mirror");
            break;
        case "point":
        case "parallel":
            type_select.val(`${element.type}_source`);
            break;
        default:
            type_select.val(element.type);
    }

    const settings_grid = $("<section>").attr("id", "element-settings-grid").appendTo(settings);
    for (const key of c.elements_settings[element.type]!) {
        if (!Object.hasOwn(element, key)) continue;

        switch (key) {
            case "name":
                settings_grid.append($("<div>").text("Name"));
                settings_grid.append($("<input>").attr("type", "text").data("setting", "name").val(element.name));
                break;
            case "position":
                settings_grid.append($("<div>").text("X"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any"}).data("setting", "x").val(element.position.x));
                settings_grid.append($("<div>").text("Y"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any"}).data("setting", "y").val(element.position.y));
                break;
            case "unit_vector":
                settings_grid.append($("<div>").text("Rotation (deg)"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any"}).data("setting", "rotation").val(element.rotation));
                break;
            case "focal_length":
                settings_grid.append($("<div>").text("Focal Length"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any", "min": 0}).data("setting", "focal_length").val(Math.abs(element.focal_length)));
                break;
            case "size":
                settings_grid.append($("<div>").text("Size"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any", "min": 0}).data("setting", "size").val(element.size));
                break;
            case "density":
                settings_grid.append($("<div>").text("Density"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any", "min": 0}).data("setting", "density").val(element.density));
                break;
            case "angle":
                settings_grid.append($("<div>").text("Angle (deg)"));
                settings_grid.append($("<input>").attr({"type": "number", "step": "any", "min": 0, "max": 360}).data("setting", "angle").val(element.angle));
                break;
        }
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
    c.center_on(c.elements.get(id)!.position);
    c.render_frame();
}

export function delete_element(c: CanvasControl, id: number) {
    $(".element-list-item > button").filter(function() { return $(this).data("id") === id }).parent().remove();
    c.remove_element(id);

    c.selected_elements.selected = [];
    toggle_element_settings(c, false);
    c.update_light_path();
}

export function reload_general_settings(c: CanvasControl) {
    $("#general-settings input").each(function() {
        const setting = $(this).data("setting") as keyof CanvasControl;
        $(this).val(c[setting]);
    });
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
