import $ from "jquery";

// The currently opened state-selection menu slot, if any.
let select_slot: JQuery<HTMLElement>;

enum invslot_state {
    unknown = "unknown",
    fossil = "fossil",
    blank = "blank",
    barrier = "barrier",
    next = "next"
}

enum invslot_state_image {
    unknown = "url('images/inventory_slots/brown_stained_glass_pane.png')",
    fossil = "url('images/inventory_slots/white_stained_glass_pane.png')",
    blank = "url('images/inventory_slots/blank.png')",
    barrier = "url('images/inventory_slots/barrier.png')",
    next = "url('images/inventory_slots/lime_stained_glass_pane.png')"
}

// When a fossil excavation progress percentage is entered, this stores the
// inferred fossil size so candidates can be narrowed to matching patterns.
let fossil_count: number = -1;
let excavator_states: invslot_state[][] = Array.from({length: 6}, () => Array(9).fill(invslot_state.unknown));

function fossil_solver_reset() {
    // Return every excavator slot to its unexamined state and restart the grid.
    $("#fossil-solver-excavator .invslot").data("state", invslot_state.unknown);
    $("#fossil-solver-excavator .invslot-item").css("background-image", invslot_state_image.unknown).empty();
    $("#fossil-solver-selection").addClass("invisible");
    $("#fossil-solver-progress").val("");
    fossil_count = -1;
    excavator_states = Array.from({length: 6}, () => Array(9).fill(invslot_state.unknown));
    fossil_solver_next_place();
}

function fossil_solver_progress_oninput(element: HTMLElement) {
    const progress = $(element).val() as number;
    if (Number(progress) > 0 && Number(progress) < 100) {
        // Count the fossil cells already marked on the grid, then estimate the
        // complete fossil size from the displayed excavation progress.
        let fossil = 0;
        for (let y=0; y<6; y++) {
            for (let x=0; x<9; x++) {
                if (excavator_states[y]![x] === invslot_state.fossil) {
                    fossil++;
                }
            }
        }

        fossil_count = Math.round(fossil / Number(progress) * 100);
        fossil_solver_next_place();
    } else {
        // If the progress input is cleared or invalid, reset the fossil count and recalculate.
        fossil_count = -1;
        fossil_solver_next_place();
    }
}

function transform_pattern(pattern: number[][], transformation: number): number[][] {
    const height = pattern.length;
    const width = pattern[0]!.length;
    // Preserve the source matrix because each transformation must be derived
    // independently from it.
    const pattern_copy = [...pattern];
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
    for (let i=0; i<6; i++) {
        for (let j=0; j<9; j++) {
            if (excavator_states[i]![j] === invslot_state.next) {
                excavator_states[i]![j] = invslot_state.unknown;
                const invslot = $("#fossil-solver-excavator > .ui-row:eq(" + i + ") > .invslot:eq(" + j + ")");
                invslot.data("state", invslot_state.unknown);
                invslot.children(".invslot-item").css("background-image", invslot_state_image.unknown).empty();
            }
        }
    }
    // Counts how many valid fossil placements cover each excavator position.
    const fossil_excavator: number[][] = Array.from({length: 6}, () => Array(9).fill(0));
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
    let fossil = 0;
    const empty_slots: [number, number][] = [];
    const fossil_slots: [number, number][] = [];
    for (let y=0; y<6; y++) {
        for (let x=0; x<9; x++) {
            if (excavator_states[y]![x] === invslot_state.fossil) {
                fossil_slots.push([y, x]);
            } else if (excavator_states[y]![x] === invslot_state.blank) {
                empty_slots.push([y, x]);
            }
        }
    }
    if (fossil_count !== -1) {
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
                    for (const slot of empty_slots) {
                        if (slot[0] >= y && slot[0] < y + fossil_pattern.length && slot[1] >= x && slot[1] < x + fossil_pattern[0]!.length) {
                            if (fossil_pattern[slot[0] - y]![slot[1] - x] === 1) {
                                add_to_excavator = false;
                                break;
                            }
                        }  
                    }

                    // Every known fossil cell must be inside this placement, and
                    // its corresponding pattern cell must be filled.
                    for (const slot of fossil_slots) {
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
        for (const i of fossil_slots) {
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
                excavator_states[next_slot[0]!]![next_slot[1]!] = invslot_state.fossil;

                const invslot = $("#fossil-solver-excavator > .ui-row:eq(" + next_slot[0] + ") > .invslot:eq(" + next_slot[1] + ")");
                invslot.data("state", invslot_state.fossil);
                invslot.children(".invslot-item").css("background-image", invslot_state_image.fossil);
                fossil_solver_next_place(true);
            } else {
                $("#fossil-solver-reveal").remove();
            }
        } else {
            if (max_value) {
                excavator_states[next_slot[0]!]![next_slot[1]!] = invslot_state.next;

                // Highlight the recommended slot in green and show the
                // percentage of valid placements that include it.
                const slot_text = $("<div>").css({"display": "grid", "height": "48px", "width": "48px"}).append($("<div>").css({"font-size": "15px", "justify-self": "center", "align-self": "center"}).html(Math.round(max_value / fossil * 100) + "%"));

                const invslot = $("#fossil-solver-excavator > .ui-row:eq(" + next_slot[0] + ") > .invslot:eq(" + next_slot[1] + ")");
                invslot.data("state", invslot_state.next);
                invslot.children(".invslot-item").css("background-image", invslot_state_image.next).append(slot_text);
            }
            if (fossil === 1 && max_value) {
                // Once only one placement remains, let the user reveal the
                // solution with the dedicated button.
                $("#fossil-solver > section > div:eq(2)").prepend($("<button>").attr("id", "fossil-solver-reveal").addClass("text-button").html("Reveal"));
            }
        }
    }
}

window.onload = function() {
    // Build the 6 x 9 excavator grid and the 1 x 3 state-selection popup.
    for (let i=0; i<6; i++) {
        const row = $("<div>").addClass("ui-row");
        $("#fossil-solver-excavator").append(row);
        for (let j=0; j<9; j++) {
            row.append($('<div>').addClass("invslot").data({"state": invslot_state.unknown, "row": i, "col": j}).append($("<div>").addClass("invslot-item").css("background-image", invslot_state_image.unknown).css("cursor", "pointer")));
        }
    }

    const selection_row = $("<div>").addClass("ui-row");
    $("#fossil-solver-selection").append(selection_row);
    for (let i=0; i<3; i++) {
        selection_row.append($("<div>").addClass("invslot").data({"state": invslot_state.unknown}).append($("<div>").addClass("invslot-item").css("background-image", invslot_state_image.unknown).css("cursor", "pointer")));
    }

    fossil_solver_reset();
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
    let select_list = [invslot_state.blank, invslot_state.fossil, invslot_state.unknown, invslot_state.barrier];
    let slot_item = select_slot.data("state") as invslot_state;
    console.log("slot_item: " + slot_item);
    if (slot_item === invslot_state.next) {
        slot_item = invslot_state.unknown;
    }
    select_list = select_list.filter(function(item) {
        return item !== slot_item;
    });
    for (let i=0; i<3; i++) {
        // $("#fossil-solver-selection > .ui-row > .invslot:eq(" + i + ") > .invslot-item").css("background-image", "url('images/inventory_slots/" + select_list[i] + "')");
        const state = select_list[i]!;
        const invslot = $("#fossil-solver-selection > .ui-row > .invslot:eq(" + i + ")");
        invslot.data("state", state);
        invslot.children(".invslot-item").css("background-image", invslot_state_image[state]).empty();
    }
});

$("#fossil-solver-selection").on("click", ".invslot", function() {
    if ($(this).data("state") !== invslot_state.barrier) {
        const state = $(this).data("state") as invslot_state;
        excavator_states[select_slot.data("row")]![select_slot.data("col")] = state;
        select_slot.data("state", state);
        select_slot.children().css("background-image", invslot_state_image[state]).empty();

        $("#fossil-solver-progress").val("");
        fossil_solver_next_place();
    }

    $("#fossil-solver-selection").addClass("invisible");
});
