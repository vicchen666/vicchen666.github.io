import $ from "jquery";

// The currently opened state-selection menu slot, if any.
let select_slot: JQuery<HTMLElement>;

// When a fossil excavation progress percentage is entered, this stores the
// inferred fossil size so candidates can be narrowed to matching patterns.
let fossil_count: number | null = null;

enum invslot_state_image {
    blank = "url('images/inventory_slots/blank.png')",
    fossil = "url('images/inventory_slots/white_stained_glass_pane.png')",
    unknown = "url('images/inventory_slots/brown_stained_glass_pane.png')",
    barrier = "url('images/inventory_slots/barrier.png')"
}

function fossil_solver_reset() {
    // Return every excavator slot to its unexamined state and restart the grid.
    $("#fossil-solver-excavator .invslot-item").css("background-image", invslot_state_image.unknown).empty();
    $("#fossil-solver-selection").addClass("invisible");
    $("#fossil-solver-progress").val("");
    fossil_count = null;
    fossil_solver_next_place();
}

function fossil_solver_progress_oninput(element: HTMLElement) {
    let progress: string = $(element).val() as string;
    if (progress === null) {
        // An empty progress field means the size constraint is unknown.
        fossil_count = null;
        fossil_solver_next_place();
    } else if (Number(progress) > 0 && Number(progress) < 100) {
        // Count the fossil cells already marked on the grid, then estimate the
        // complete fossil size from the displayed excavation progress.
        let fossil = 0;
        let slot_item: string;
        for (let y=0; y<6; y++) {
            for (let x=0; x<9; x++) {
                let slot: JQuery<HTMLElement>;
                slot = $("#fossil-solver-excavator > .ui-row:eq(" + y + ") > .invslot:eq(" + x + ") > .invslot-item");
                slot_item = slot.css("background-image").split("/").pop()!.replace(/\"|\)/g, "");
                if (slot_item === "white_stained_glass_pane.png") {
                    fossil++;
                }
            }
        }
            fossil_count = Math.round(fossil / Number(progress) * 100);
            fossil_solver_next_place();
        }
}

function transform_pattern(pattern: number[][], transformation: number): number[][] {
    let height = pattern.length;
    let width = pattern[0]!.length!;
    // Preserve the source matrix because each transformation must be derived
    // independently from it.
    let pattern_copy = [...pattern];
    if (transformation === 0) { // Clockwise
        pattern = Array.from({length: width}, () => Array(height).fill(0));
        for (let j=0; j<height; j++) {
            for (let k=0; k<width; k++) {
                pattern[k]![height - 1 - j] = pattern_copy[j]![k]!;
            }
        }
    } else if (transformation === 1) { // H-clip
        pattern = Array.from({length: height}, () => Array(width).fill(0));
        for (let j=0; j<height; j++) {
            for (let k=0; k<width; k++) {
                pattern[j]![width - 1 - k] = pattern_copy[j]![k]!;
            }
        }
    } else if (transformation === 2) { // V-flip
        pattern = Array.from({length: height}, () => Array(width).fill(0));
        for (let j=0; j<height; j++) {
            for (let k=0; k<width; k++) {
                pattern[height - 1 - j]![k] = pattern_copy[j]![k]!;
            }
        }
    } else if (transformation === 3) { // Transpose
        pattern = Array.from({length: width}, () => Array(height).fill(0));
        for (let j=0; j<height; j++) {
            for (let k=0; k<width; k++) {
                pattern[k]![j] = pattern_copy[j]![k]!;
            }
        }
    }

    return pattern;
}

function fossil_solver_next_place(reveal=false) {
    // Remove highlights and percentages from the previous solver calculation.
    $("#fossil-solver-excavator > .ui-row > .invslot > .invslot-item").filter(function () {
        return $(this).css("background-image").indexOf("lime_stained_glass_pane.png") !== -1;
    }).css("background-image", invslot_state_image.unknown).empty();
    // Counts how many valid fossil placements cover each excavator position.
    let fossil_excavator: number[][] = Array.from({length: 6}, () => Array(9).fill(0));
    // Fossil patterns are 0/1 masks: 1 is a filled fossil block and 0 is empty.
    let fossil_patterns = [[[0,1,0,0,0,0], // Claw fossil
                            [1,1,1,1,0,0],
                            [0,1,1,0,1,0],
                            [0,1,0,1,0,1],
                            [0,0,1,0,1,0]],
                            [[0,0,0,0,1], // Tusk fossil
                            [0,1,0,0,1],
                            [1,0,0,0,1],
                            [0,1,0,1,0],
                            [0,0,1,0,0]],
                            [[0,0,1,1,0,0], // Ugly fossil
                            [0,1,1,1,1,0],
                            [1,1,1,1,1,1],
                            [0,1,1,1,1,0]],
                            [[1,1,1,1,1], // Helix
                            [1,0,0,0,1],
                            [1,0,1,0,1],
                            [1,0,1,1,1]],
                            [[0,0,0,1,0,0,0], // Webbed fossil
                            [1,0,0,1,0,0,1],
                            [0,1,0,1,0,1,0],
                            [0,0,1,1,1,0,0]],
                            [[1,0,1,0,1], // Footprint fossil
                            [1,0,1,0,1],
                            [0,1,1,1,0],
                            [0,1,1,1,0],
                            [0,0,1,0,0]],
                            [[0,0,0,0,0,0,1,1], // Clubbed fossil
                            [0,1,0,0,0,0,1,1],
                            [1,0,0,0,0,1,0,0],
                            [0,1,1,1,1,0,0,0]],
                            [[0,0,1,1,0,0], // Spine fossil
                            [0,1,1,1,1,0],
                            [1,1,1,1,1,1]]];
    // -1 leaves the pattern unchanged; the other values apply one transformation
    // before a placement is tried. Arrays correspond by fossil index above.
    let fossil_variant = [[-1,1,2,3], [-1,0,0,3], [-1,0,0,0], [-1,0,2,3], [-1,0,0,0], [-1,0,0,0], [-1,1,2,1], [-1,0,0,0]]; // 0: Clockwise 1: H-flip 2: V-flip 3: Transpose
    let slot_item: string, fossil = 0, empty_slots: [number, number][] = [], fossil_slots: [number, number][] = [];
    // Read all marked positions once; blank and barrier states are excluded
    // while white marks are known fossil cells.
    for (let y=0; y<6; y++) {
        for (let x=0; x<9; x++) {
            slot_item = $("#fossil-solver-excavator > .ui-row:eq(" + y + ") > .invslot:eq(" + x + ") > .invslot-item").css("background-image").split("/").pop()!.replace(/\"|\)/g, "");
            if (slot_item === "white_stained_glass_pane.png") {
                fossil_slots.push([y, x]);
            } else if (slot_item === "blank.png") {
                empty_slots.push([y, x]);
            }
        }
    }
    if (fossil_count !== null) {
        // The progress estimate gives the exact fossil cell count, which narrows
        // the search to its matching fossil pattern(s).
        fossil_variant = [13, 8, 16, 14, 10, 13, 11, 12].map((v,i) => v === fossil_count ? fossil_variant[i]! : null).filter(v => v !== null);
        fossil_patterns = [13, 8, 16, 14, 10, 13, 11, 12].map((v,i) => v === fossil_count ? fossil_patterns[i]! : null).filter(v => v !== null);
    }
    for (let i=0; i<fossil_patterns.length; i++) {
        let fossil_pattern = fossil_patterns[i]!;
        for (let transformation=0; transformation<4; transformation++) {
            fossil_pattern = transform_pattern(fossil_pattern, fossil_variant[i]![transformation]!);
            // Restrict placement offsets to coordinates that keep the pattern
            // completely inside the 6-row by 9-column excavator grid.
            for (let y=0; y<7-fossil_pattern.length; y++) {
                for (let x=0; x<10-fossil_pattern[0]!.length; x++) {
                    let add_to_excavator = true;

                    // A blank cell cannot overlap a filled block in a valid fossil.
                    for (let slot of empty_slots) {
                        if (slot[0] >= y && slot[0] < y + fossil_pattern.length && slot[1] >= x && slot[1] < x + fossil_pattern[0]!.length) {
                            if (fossil_pattern[slot[0] - y]![slot[1] - x] === 1) {
                                add_to_excavator = false;
                                break;
                            }
                        }  
                    }

                    // Every known fossil cell must be inside this placement, and
                    // its corresponding pattern cell must be filled.
                    for (let slot of fossil_slots) {
                        if (slot[0] < y || slot[0] >= y + fossil_pattern.length || slot[1] < x || slot[1] >= x + fossil_pattern[0]!.length) {
                            add_to_excavator = false;
                            break;
                        } else if (fossil_pattern[slot[0] - y]![slot[1] - x] === 0) {
                            add_to_excavator = false;
                            break;
                        }
                    }
                    if (add_to_excavator) {
                        // This is one possible fossil; add all of its blocks to
                        // the coverage heatmap used to choose the next dig.
                        fossil++;
                        for (let column=0; column<fossil_pattern.length; column++) {
                            for (let row=0; row<fossil_pattern[0]!.length; row++) {
                                if (fossil_pattern[column]![row]) {
                                    fossil_excavator[column + y]![row + x]!++;
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    $("#fossil-solver > section > div:eq(2) > div").html("Possible Fossils: " + fossil);
    $("#fossil-solver-reveal").remove();
    if (fossil !== 0) {
        // Known fossil blocks cannot be better next digs, so remove them
        // from consideration before finding the highest-coverage slot.
        for (let i of fossil_slots) {
            fossil_excavator[i[0]]![i[1]] = -1;
        }
        let next_slot = [0, 0], max_value = 0;
        // A higher coverage value means the slot belongs to more of the
        // remaining valid placements and is therefore a more informative dig.
        for (let i=0; i<fossil_excavator.length; i++) {
            for (let j=0; j<fossil_excavator[i]!.length; j++) {
                if (fossil_excavator[i]![j]! > 0 && (fossil_excavator[i]![j]! > max_value || max_value === fossil) && !(max_value > 0 && fossil_excavator[i]![j] === fossil)) {
                    next_slot = [i, j];
                    max_value = fossil_excavator[i]![j]!;
                }
            }
        }
        if (reveal) {
            // Reveal mode digs the recommended slot as a fossil cell and
            // immediately recalculates the remaining possibilities.
            if (max_value) {
                $("#fossil-solver-excavator > .ui-row:eq(" + next_slot[0] + ") > .invslot:eq(" + next_slot[1] + ") > .invslot-item").css("background-image", "url('images/inventory_slots/white_stained_glass_pane.png')");
                fossil_solver_next_place(true);
            } else {
                $("#fossil-solver-reveal").remove();
            }
        } else {
            if (max_value) {
                // Highlight the recommended slot in green and show the
                // percentage of valid placements that include it.
                $("#fossil-solver-excavator > .ui-row:eq(" + next_slot[0] + ") > .invslot:eq(" + next_slot[1] + ") > .invslot-item").css("background-image", "url('images/inventory_slots/lime_stained_glass_pane.png')").append('<div style="display: grid; height: 48px;width: 48px;"><div style="font-size: 15px; justify-self: center;align-self: center;">' + Math.round(max_value / fossil * 100) + '%</div></div>');
            }
            if (fossil === 1 && max_value) {
                // Once only one placement remains, let the user reveal the
                // solution with the dedicated button.
                $("#fossil-solver > section > div:eq(2)").prepend('<button id="fossil-solver-reveal" class="text-button">Reveal</button>');
            }
        }
    }
}

window.onload = function() {
    // Build the 6 x 9 excavator grid and the 1 x 3 state-selection popup.
    for (let i=0; i<6; i++) {
        $("#fossil-solver-excavator").append('<div class="ui-row"></div>');
    }
    for (let i=0; i<9; i++) {
        $("#fossil-solver-excavator > .ui-row").append('<div class="invslot"><div class="invslot-item" style="background-image: url(\'images/inventory_slots/brown_stained_glass_pane.png\'); cursor: pointer;"></div></div>');
    }
    $("#fossil-solver-selection").append('<div class="ui-row"></div>');
    for (let i=0; i<3; i++) {
        $("#fossil-solver-selection > .ui-row").append('<div class="invslot"><div class="invslot-item" style="background-image: url(\'images/inventory_slots/brown_stained_glass_pane.png\'); cursor: pointer;"></div></div>');
    }
    fossil_solver_next_place();
}
$("#fossil-solver-reset").on("click", function() {
    fossil_solver_reset();
});
$("#fossil-solver-progress").on("input", function() {
    fossil_solver_progress_oninput(this);
});
$("#fossil-solver").on("click", "#fossil-solver-reveal", function() {
    fossil_solver_next_place(true);
})
$("#fossil-solver-excavator").on("click", ".invslot", function(e) {
    // Open the state menu beside the clicked excavator slot.
    select_slot = $(this);
    $("#fossil-solver-selection").removeClass("invisible").css({
        "top": e.pageY - 110 + "px",
        "left": e.pageX + 10 + "px"
    });
    // Build the selectable states while omitting the slot's current state.
    let select_list = ["blank.png", "white_stained_glass_pane.png", "brown_stained_glass_pane.png", "barrier.png"];
    let slot_item = 
    select_slot.children().css("background-image").split("/").pop()!.replace(/\"|\)/g, "");
    if (slot_item === "lime_stained_glass_pane.png") {
        slot_item = "brown_stained_glass_pane.png";
    }
    select_list = select_list.filter(function(item) {
        return item !== slot_item;
    });
    for (let i=0; i<3; i++) {
        $("#fossil-solver-selection > .ui-row > .invslot:eq(" + i + ") > .invslot-item").css("background-image", "url('images/inventory_slots/" + select_list[i] + "')");
    }
});
$("#fossil-solver-selection").on("click", ".invslot", function() {
    if ($(this).children().css('background-image').split('/').pop()!.replace(/\"|\)/g, '') !== "barrier.png") {
        // Barriers are display-only menu separators, not grid states.
        $("#fossil-solver-excavator > .ui-row > .invslot > .invslot-item").filter(function () {
            return $(this).css("background-image").indexOf("lime_stained_glass_pane.png") !== -1;
        }).css("background-image", "url('images/inventory_slots/brown_stained_glass_pane.png')").empty();
        select_slot.children().css('background-image', $(this).children().css('background-image'));
        // Changing the grid invalidates the previous progress estimate, so clear
        // that input and perform a fresh all-pattern calculation.
        $("#fossil-solver-progress").val("");
        fossil_solver_next_place();
    }
    $("#fossil-solver-selection").addClass("invisible");
});
