import $ from "jquery";
import CanvasControl from "./canvas_control.mjs";
import { Element } from "./canvas_control.mjs";
import * as utils from "./utils.mjs";
import * as storage from "./storage.mjs";
import { Vector2D } from "../vectors.mjs";

const TAU = Math.PI * 2;
let c = new CanvasControl($("#main-canvas > canvas")[0] as HTMLCanvasElement);

window.addEventListener("beforeunload", e => {
    e.preventDefault();
    e.returnValue = "";
    return "";
});

document.addEventListener("keydown", e => {
    const active = document.activeElement;
    if (active === null) return;
    if (active.tagName === "INPUT" || active.tagName === "TEXTAREA") {
        return;
    }
    const key = e.key.toLowerCase();

    if ($("dialog[open]").length) {
        switch (key) {
            case "i":
                ($("#info-box")[0] as HTMLDialogElement).close();
                break;
        }
        return;
    };

    switch (key) {
        case "i":
            ($("#info-box")[0] as HTMLDialogElement).showModal();
            break;
        case "delete":
        case "backspace":
        case "d":
            if (!c.selected_elements.selected.length) return;
            utils.delete_element(c, c.selected_elements.selected[c.selected_elements.selected.length - 1]!);
            break;
        case "c":
            if (!c.selected_elements.selected.length) return;
            utils.center_element(c, c.selected_elements.selected[c.selected_elements.selected.length - 1]!);
            break;
        case "s":
            storage.download_project(c);
            break;
        case "o":
            $("#button-open").click();
            break;
    }
});

$(".tab").on("click", function() {
    const index = $(this).index();
    $(this).css("border-width", "0"); 
    $(this).css("cursor", "default");
    $(this).removeClass("clickable");
    switch (index) {
        case 0:
            $(this).siblings().css({"border-width": "0 0 1px 1px", "cursor": "pointer"}).addClass("clickable");
            $("#element-add").removeClass("invisible");
            $("#element-list").addClass("invisible");
            break;
        case 1:
            $(this).siblings().css({"border-width": "0 1px 1px 0", "cursor": "pointer"}).addClass("clickable");
            $("#element-add").addClass("invisible");
            $("#element-list").removeClass("invisible");
            break;
    }
});

$(".element-add-item > button").on("click", function() {
    const position = c.get_canvas_center().round();
    const is_convex = $(this).data("type") === "convex_lens" || $(this).data("type") === "convex_mirror";
    let type = $(this).data("type");
    if (type === "convex_lens" || type === "concave_lens") {
        type = "lens";
    } else if (type === "convex_mirror" || type === "concave_mirror") {
        type = "mirror";
    }

    const element = new Element(c.next_id, `${$(this).text()} ${c.next_name.element!++}`, type, position, is_convex);
    
    // const element = {id: c.next_id, name:`New ${$(this).text()}`, type: "lens", position: position, size: 400, rotation: -90, unit_vector: [0, -1], angle: 90, focal_length: 200, density: 100};
    // switch($(this).parent().index()) {
    //     case 1:
    //         element.focal_length = -200;
    //         break;
    //     case 2:
    //         element.type = "mirror";
    //         element.focal_length = -200;
    //         break;
    //     case 3:
    //         element.type = "mirror";
    //         break;
    //     case 4:
    //         element.type = "flat_mirror";
    //         break;
    //     case 5:
    //         element.type = "barrier";
    //         break;
    //     case 6:
    //         element.type = "point";
    //         element.rotation = 0;
    //         element.unit_vector = [1, 0];
    //         break;
    //     case 7:
    //         element.type = "parallel";
    //         element.rotation = 0;
    //         element.unit_vector = [1, 0];
    //         break;
    // }

    $("#element-list").append($("<li>").addClass("element-list-item").append($("<button>").data("id", c.next_id++).text(element.name)));
    c.add_element(element);
    c.update_light_path();
});

$("#element-list").on("click", "> .element-list-item > button", function() {
    const element_id = +$(this).data("id");
    const selected_id = c.selected_elements.selected[0];
    if (element_id === selected_id) {
        c.selected_elements.selected = [];
        $(this).removeClass("selected");
        utils.toggle_element_settings(c, false);
    } else {
        c.selected_elements.selected = [element_id];
        $(".element-list-item > button").removeClass("selected");
        $(this).addClass("selected");
        utils.reload_element_settings(c, element_id);
    }
}).on("mouseenter", "> .element-list-item > button", function () {
    c.selected_elements.hovered = +$(this).data("id");
}).on("mouseleave", "> .element-list-item > button", function() {
    c.selected_elements.hovered = -1;
});

$("#element-settings").on("change", "> #element-settings-select-type", function() {
    const id = $("#element-settings-title").data("id");
    switch($(this).val()) {
        case "concave_lens":
            c.elements.get(id)!.focal_length = -Math.abs(c.elements.get(id)!.focal_length);
            c.elements.get(id)!.type = "lens";
            break;
        case "convex_lens":
            c.elements.get(id)!.focal_length = Math.abs(c.elements.get(id)!.focal_length);
            c.elements.get(id)!.type = "lens";
            break;
        case "concave_mirror":
            c.elements.get(id)!.focal_length = Math.abs(c.elements.get(id)!.focal_length);
            c.elements.get(id)!.type = "mirror";
            break;
        case "convex_mirror":
            c.elements.get(id)!.focal_length = -Math.abs(c.elements.get(id)!.focal_length);
            c.elements.get(id)!.type = "mirror";
            break;
        case "flat_mirror":
            c.elements.get(id)!.type = "flat_mirror";
            break;
        case "barrier":
            c.elements.get(id)!.type = "barrier";
            break;
        case "point_source":
            c.elements.get(id)!.type = "point";
            break;
        case "parallel_source":
            c.elements.get(id)!.type = "parallel";
            break;
    }
    utils.reload_element_settings(c, id);
    c.update_light_path();
}).on("input", "#element-settings-grid > input", function() {
    const type = $("#element-settings-title").data("type");
    const id = $("#element-settings-title").data("id");
    switch($(this).data("setting")) {
        case "name":
            if($(this).val()) {
                c.elements.get(id)!.name = $(this).val();
                $(".element-list-item > button").filter(function() { return $(this).data("id") === c.elements.get(id)!.id }).text($(this).val());
            }
            break;
        case "x":
            c.elements.get(id)!.position.x = +$(this).val();
            break;
        case "y":
            c.elements.get(id)!.position.y = +$(this).val();
            break;
        case "rotation":
            c.elements.get(id)!.unit_vector = new Vector2D(Math.cos(+$(this).val() / 360 * TAU), Math.sin(+$(this).val() / 360 * TAU));
            break;
        case "focal_length":
            if ($(this).val() > 0) {
                if ($("#element-settings-select-type").val() === "concave_lens" || $("#element-settings-select-type").val() === "convex_mirror") {
                    c.elements.get(id)!.focal_length = -$(this).val();
                } else {
                    c.elements.get(id)!.focal_length = +$(this).val();
                }
            }
            break;
        case "size":
            if ($(this).val() > 0) {
                c.elements.get(id)!.size = +$(this).val();
            }
            break;
        case "density":
            if ($(this).val() > 0) {
                c.elements.get(id)!.density = +$(this).val();
            }
            break;
        case "angle":
            if ($(this).val() >= 0 && $(this).val() <= 360) {
                c.elements.get(id)!.angle = +$(this).val();
            }
            break;
    }
    c.update_light_path();
}).on("click", "#element-center", function() {
    const id = $("#element-settings-title").data("id");
    utils.center_element(c, id);
}).on("click", "#element-delete", () => {
    const id = $("#element-settings-title").data("id");
    utils.delete_element(c, id);
});

$("#general-settings-icon").on("click", function() {
    $("#general-settings").toggleClass("invisible");
});

$(".general-settings-section-grid > input").on("change", function() {
    if ($(this).parent().data("setting_type") === "ray_rendering") {
        const setting = $(this).data("setting") as keyof CanvasControl;
        if (+$(this).val()! < 0) {
            $(this).val(c[setting]);
            return;
        }

        if (setting === "max_distance") {
            c.max_distance = +$(this).val()!;
        } else if (setting === "fill_length") {
            if (+$(this).val()! === 0 && +$(this).val()! + c.sep_length === 0) {
                $(this).val(c[setting]);
                return;
            }
            c.fill_length = +$(this).val()!;
        } else if (setting === "sep_length") {
            if (+$(this).val()! === 0 && +$(this).val()! + c.fill_length === 0) {
                $(this).val(c[setting]);
                return;
            }

            c.sep_length = +$(this).val()!;
        }

        c.update_light_path();
    }
});

$("#button-info").on("click", function() {
    ($("#info-box")[0] as HTMLDialogElement).showModal();
});

$("#info-box-close").on("click", function() {
    ($("#info-box")[0] as HTMLDialogElement).close();
});

$("#button-download").on("click", () => {
    storage.download_project(c);
});

$("#button-open").on("click", () => {
    storage.open_project().then(new_c => {
        if (new_c !== null) {
            c.destroy();
            c = new_c;
            c.update_light_path();
            c.activate();
        }
        c.render_frame();
    });
});

c.activate();
